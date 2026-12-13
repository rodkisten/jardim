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

export type FailureReporter = (
  source: Failure,
  error: unknown,
  requestId?: string,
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
  return (source, error, requestId) => {
    try {
      capture(error instanceof Error ? error : new Error("Non-Error thrown"), {
        tags: {
          source,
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
          filename: /^(?:(?:app|file):\/\/\/)?(?:dist\/)?(?:worker|index)\.js$/.test(
            frame.filename ?? "",
          )
            ? frame.filename
            : undefined,
          function: safeFunctionName(frame.function),
          lineno: frame.lineno,
          colno: frame.colno,
          in_app: frame.in_app,
        })),
      },
    }));

    // Build an allowlisted event instead of trying to redact arbitrary personal data.
    return {
      type: event.type,
      event_id: event.event_id,
      timestamp: event.timestamp,
      platform: "javascript",
      level: "error",
      environment: "production",
      release: releasePattern.test(event.release ?? "")
        ? event.release
        : undefined,
      exception: exception ? { values: exception } : undefined,
      message: exception?.length ? undefined : "Worker failure: " + source,
      fingerprint: exception?.some((value) => value.stacktrace.frames?.length)
        ? ["{{ default }}", source]
        : ["worker", source],
      tags: {
        runtime: "cloudflare-worker",
        service: "jardim-api",
        source,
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
