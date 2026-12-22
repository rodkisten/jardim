import type { ErrorEvent } from "@sentry/cloudflare";

const sources = [
  "request",
  "response",
  "metadata",
  "media",
  "ocr",
  "spotify",
  "session",
  "uncaught",
] as const;

type Failure = (typeof sources)[number];
type TelemetryEnv = { RUSTRAK_DSN?: string; APP_RELEASE?: string };

const publicRouteLabels = new Set([
  "/v1/events/batch",
  "/v2/spotify/callback",
  "/v2/inbox/events",
  "/v2/faith/publications",
  "/faith/publications",
  "/auth/login",
  "/v2/cultural-import",
  "/v2/activity",
  "/v2/activity/overview",
  "/v2/inbox",
  "/v2/tweet-preview",
  "/v2/github-preview",
  "/v2/link-preview",
  "/v2/link-thumbnail",
  "/v2/preview-diagnostics",
  "/auth/logout",
  "/faith/scriptorium",
  "/faith/lectio",
  "/faith/saints/image",
  "/faith/saints/calendar",
  "/faith",
  "/v2/search",
  "/v2/ocr/search",
  "/v2/ocr/status",
  "/v2/cloud-sync/status",
  "/v2/cloud-sync/pull",
  "/v2/cloud-sync/push",
  "/v2/preferences",
  "/v2/discovery/cities",
  "/v2/discovery/books",
  "/v2/intelligence/plan",
  "/v2/intelligence/search",
  "/v2/oracle/usage",
  "/v2/oracle/astro",
  "/v2/integrations",
  "/v2/music/acoustic-enrichment",
  "/v2/lastfm/history",
  "/v2/spotify/history",
  "/v2/spotify/track",
  "/v2/spotify/start",
  "/v2/spotify/sync",
  "/v2/spotify",
  "/v2/tmdb/imdb",
  "/v2/tmdb/search",
  "/v2/weather",
  "/v2/weather/search",
  "/v2/capsules",
  "/v2/mutations",
  "/v2/sync/pull",
  "/v1/devices",
  "/v1/sync/push",
  "/v1/memories",
  "/v1/sync/pull",
  "/v1/sync/bootstrap",
  "/v1/*",
  "/v2/*",
  "/faith/*",
  "/auth/*",
  "/frontend",
]);
const httpMethods = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
const traceIdPattern = /^(?!0{32}$)[a-f0-9]{32}$/;
type RequestContext = { route: string; method: string; trace_id?: string; http_status?: string };

// Static labels only; never send a path parameter, query, cookie, or body.
export function requestDiagnostics(request: Request): RequestContext {
  const path = new URL(request.url).pathname;
  const prefix = ["/v1", "/v2", "/faith", "/auth"].find((value) =>
    path.startsWith(value + "/"),
  );
  const label = publicRouteLabels.has(path)
    ? path
    : prefix
      ? prefix + "/*"
      : "/frontend";
  const trace = /^00-([a-f0-9]{32})-([a-f0-9]{16})-[a-f0-9]{2}$/.exec(
    request.headers.get("traceparent") ?? "",
  );
  return {
    route: label,
    method: httpMethods.has(request.method) ? request.method : "OTHER",
    ...(trace && traceIdPattern.test(trace[1]!) && !/^0{16}$/.test(trace[2]!)
      ? { trace_id: trace[1] }
      : {}),
  };
}

function safeRequestTags(tags: Record<string, unknown> | undefined): Record<string, string> {
  const route = tags?.route;
  const method = tags?.method;
  const traceId = tags?.trace_id;
  const status = tags?.http_status;
  return {
    ...(typeof status === "string" && /^5[0-9]{2}$/.test(status) ? { http_status: status } : {}),
    ...(typeof route === "string" && publicRouteLabels.has(route) ? { route } : {}),
    ...(typeof method === "string" && httpMethods.has(method) ? { method } : {}),
    ...(typeof traceId === "string" && traceIdPattern.test(traceId) ? { trace_id: traceId } : {}),
  };
}

export type FailureReporter = (
  source: Failure,
  error: unknown,
  requestId?: string,
  requestContext?: RequestContext,
) => void;

type Capture = (
  error: unknown,
  context: { tags: Record<string, string> },
) => unknown;

const requestIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const releasePattern = /^[a-f0-9]{40}$/i;

export function rustrakDsn(value?: string) {
  try {
    const dsn = new URL(value ?? "");
    // Never allow arbitrary destinations or secret DSN components.
    if (
      dsn.origin === "https://errors.migos.club" &&
      dsn.pathname === "/2" &&
      /^[a-z0-9_-]+$/i.test(dsn.username) &&
      !dsn.password &&
      !dsn.search &&
      !dsn.hash
    ) {
      return value;
    }
  } catch {
    // Missing or malformed configuration disables reporting.
  }
  return undefined;
}

export function createFailureReporter(capture: Capture): FailureReporter {
  return (source, error, requestId, requestContext) => {
    try {
      capture(error instanceof Error ? error : new Error("Non-Error thrown"), {
        tags: {
          source,
          ...safeRequestTags(requestContext),
          ...(requestId && requestIdPattern.test(requestId)
            ? { request_id: requestId }
            : {}),
        },
      });
    } catch {
      // Telemetry must never interrupt requests or scheduled jobs.
      console.warn("rustrak.capture_failed");
    }
  };
}

// Exception messages can contain diary content, SQL parameters or credentials.
// Only fixed diagnostic phrases and engine error categories are exported.
const safeMessages = new Set([
  "Invariant failed",
  "database unavailable",
  "Scheduled Spotify sync failed",
  "Failed to fetch",
  "NetworkError when attempting to fetch resource.",
  "The operation was aborted.",
]);

function diagnosticMessage(value: string | undefined, source: Failure): string {
  if (value && safeMessages.has(value)) return value;
  if (source === "response" && /^Worker returned HTTP 5[0-9]{2}$/.test(value ?? "")) return value!;
  if (/^(?:Cannot read properties of (?:undefined|null)|undefined is not an object|null is not an object)/.test(value ?? "")) {
    return "Cannot access property on null or undefined";
  }
  if (/^(?:Maximum call stack size exceeded|too much recursion)$/.test(value ?? "")) {
    return "Maximum call stack size exceeded";
  }
  return "Worker failure: " + source;
}

function safeFunctionName(value?: string) {
  return value && /^[a-zA-Z_$][a-zA-Z0-9_$.]{0,79}$/.test(value)
    ? value
    : undefined;
}

// Preserve only build-generated executable paths and debug identifiers.
function safeCodePath(value?: string) {
  return value && /^(?:(?:app|file):\/\/\/|\.\/|\/)?(?:dist\/(?:worker-release\/)?)?(?:worker|index)\.js$/.test(value)
    ? value
    : undefined;
}

function safeDebugImages(event: ErrorEvent) {
  return event.debug_meta?.images?.flatMap((image) => {
    if (image.type !== "sourcemap") return [];
    const codeFile = safeCodePath(image.code_file);
    if (!codeFile || !requestIdPattern.test(image.debug_id ?? "")) return [];
    return [{ type: "sourcemap" as const, code_file: codeFile, debug_id: image.debug_id }];
  });
}

export function createEventFilter(now = Date.now) {
  let windowStart = 0;
  let sent = 0;

  return (event: ErrorEvent): ErrorEvent | null => {
    const time = now();
    if (time - windowStart >= 60_000) {
      windowStart = time;
      sent = 0;
    }
    if (sent >= 10) return null;
    sent++;

    const tag = event.tags?.source;
    const source =
      typeof tag === "string" && sources.includes(tag as Failure)
        ? (tag as Failure)
        : event.exception?.values?.some(
              (value) => value.value === "Scheduled Spotify sync failed",
            )
          ? "spotify"
          : "uncaught";
    const requestId = event.tags?.request_id;
    const exception = event.exception?.values?.map((value) => ({
      type: ["TypeError", "RangeError", "SyntaxError", "ReferenceError", "URIError", "AggregateError"].includes(
        value.type ?? "",
      )
        ? value.type
        : "Error",
      value: diagnosticMessage(value.value, source),
      stacktrace: {
        frames: value.stacktrace?.frames?.map((frame) => ({
          // Keep only executable locations; no source context, locals or URLs.
          filename: safeCodePath(frame.filename),
          abs_path: safeCodePath(frame.abs_path),
          function: safeFunctionName(frame.function),
          lineno: frame.lineno,
          colno: frame.colno,
          in_app: frame.in_app,
        })),
      },
    }));

    const debugImages = safeDebugImages(event);

    // Build an allowlisted event instead of trying to redact arbitrary personal data.
    return {
      type: event.type,
      event_id: event.event_id,
      timestamp: event.timestamp,
      platform: "javascript",
      ...(debugImages?.length ? { debug_meta: { images: debugImages } } : {}),
      level: "error",
      environment: "production",
      release: releasePattern.test(event.release ?? "")
        ? event.release
        : undefined,
      exception: exception ? { values: exception } : undefined,
      message: exception?.length ? undefined : "Worker failure: " + source,
      fingerprint: source === "response"
        ? ["worker-response", safeRequestTags(event.tags).route ?? "unknown", safeRequestTags(event.tags).http_status ?? "unknown"]
        : exception?.some((value) => value.stacktrace.frames?.length)
        ? ["{{ default }}", source]
        : ["worker", source],
      tags: {
        runtime: "cloudflare-worker",
        service: "jardim-api",
        source,
        ...safeRequestTags(event.tags),
        ...(typeof requestId === "string" && requestIdPattern.test(requestId)
          ? { request_id: requestId }
          : {}),
      },
    };
  };
}

const filterEvent = createEventFilter();

export function sentryOptions(env: TelemetryEnv) {
  const dsn = rustrakDsn(env.RUSTRAK_DSN);
  const release = env.APP_RELEASE;
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: "production",
    release: releasePattern.test(release ?? "") ? release : undefined,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
    },
    sendClientReports: false,
    tracesSampler: () => 0,
    tracePropagationTargets: [],
    beforeSendLog: () => null,
    beforeSendMetric: () => null,
    beforeSend: filterEvent,
  };
}
