import { expect, it, vi } from "vitest";
import { createWorker } from "../apps/api/src/index";
import {
  createEventFilter,
  createFailureReporter,
  rustrakDsn,
  requestDiagnostics,
  sentryOptions,
} from "../apps/api/src/observability";

const dsn = "https://test-key@errors.migos.club/2";
const requestId = "12345678-1234-1234-1234-123456789abc";

it("uses only the configured Rustrak project and disables optional telemetry", () => {
  expect(
    sentryOptions({ RUSTRAK_DSN: dsn, APP_RELEASE: "a".repeat(40) }),
  ).toMatchObject({
    dsn,
    enabled: true,
    release: "a".repeat(40),
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    tracePropagationTargets: [],
  });
  expect(sentryOptions({ RUSTRAK_DSN: dsn }).tracesSampler()).toBe(0);
  expect(sentryOptions({ RUSTRAK_DSN: dsn }).beforeSendLog()).toBeNull();
  expect(sentryOptions({ RUSTRAK_DSN: dsn }).beforeSendMetric()).toBeNull();
  for (const value of [
    undefined,
    "https://key@example.com/2",
    "https://key@errors.migos.club/1",
    "https://key:secret@errors.migos.club/2",
    dsn + "?token=private",
  ]) {
    expect(rustrakDsn(value)).toBeUndefined();
    expect(sentryOptions({ RUSTRAK_DSN: value }).enabled).toBe(false);
  }
});

it("captures caught failures and attaches only a valid request ID", () => {
  const capture = vi.fn();
  const report = createFailureReporter(capture);
  const error = new Error("private");
  report("request", error, requestId);
  expect(capture).toHaveBeenCalledWith(error, {
    tags: { source: "request", request_id: requestId },
  });
  report("session", error, "private");
  expect(capture).toHaveBeenLastCalledWith(error, {
    tags: { source: "session" },
  });
});

it("keeps safe stack locations but discards private event data", () => {
  const filter = createEventFilter();
  const event = filter({
    type: undefined,
    release: "a".repeat(40),
    message: "private",
    request: { url: "https://example.com/?secret=private" },
    user: { email: "private" },
    extra: { notes: "private" },
    breadcrumbs: [{ message: "private" }],
    tags: { source: "request", request_id: requestId, secret: "private" },
    exception: {
      values: [{
        type: "TypeError",
        value: "private",
        stacktrace: {
          frames: [{ filename: "worker.js", lineno: 123, colno: 4, context_line: "private" }],
        },
      }],
    },
  });
  expect(event).toMatchObject({
    release: "a".repeat(40),
    tags: {
      runtime: "cloudflare-worker",
      service: "jardim-api",
      source: "request",
      request_id: requestId,
    },
    exception: {
      values: [{
        type: "TypeError",
        value: "Worker failure: request",
        stacktrace: { frames: [{ filename: "worker.js", lineno: 123, colno: 4 }] },
      }],
    },
  });
  expect(JSON.stringify(event)).not.toContain("private");
});

it("caps error events per isolate window and classifies scheduled Spotify failures", () => {
  let now = 60_000;
  const filter = createEventFilter(() => now);
  const error = {
    type: undefined,
    exception: { values: [{ value: "Scheduled Spotify sync failed" }] },
  };
  for (let i = 0; i < 10; i++) {
    expect(filter(error)?.tags?.source).toBe("spotify");
  }
  expect(filter(error)).toBeNull();
  now += 60_000;
  expect(filter(error)).not.toBeNull();
});

it("isolates SDK capture failures", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const report = createFailureReporter(() => {
      throw new Error("private");
    });
    expect(() => report("request", new Error("private"))).not.toThrow();
    expect(warn).toHaveBeenCalledWith("rustrak.capture_failed");
  } finally {
    warn.mockRestore();
  }
});

it("reports a caught request exception once and preserves the 500 response", async () => {
  const failure = new Error("database unavailable");
  const report = vi.fn();
  const worker = createWorker(report);
  const env = {
    APP_ORIGIN: "https://jardim.migos.club",
    JARDIM_PASSWORD: "test",
    DB: { prepare: () => { throw failure; } },
  } as unknown as Env;
  const response = await worker.fetch(
    new Request(env.APP_ORIGIN + "/auth/login", {
      method: "POST",
      headers: { origin: env.APP_ORIGIN },
      body: "password=test",
    }),
    env,
  );
  expect(response.status).toBe(500);
  expect(report).toHaveBeenCalledTimes(1);
  expect(report).toHaveBeenCalledWith(
    "request",
    failure,
    response.headers.get("X-Request-ID"),
    { route: "/auth/login", method: "POST" },
  );
});


it("preserves fixed diagnostic phrases, error types and executable function names", () => {
  const event = createEventFilter()({
    type: undefined,
    exception: {
      values: [
        {
          type: "TypeError",
          value: "Cannot read properties of undefined (reading 'private-note')",
          stacktrace: {
            frames: [{ filename: "worker.js", function: "handleRequest", lineno: 12 }],
          },
        },
        { type: "AggregateError", value: "database unavailable" },
      ],
    },
  });
  expect(event?.exception?.values).toMatchObject([
    {
      type: "TypeError",
      value: "Cannot access property on null or undefined",
      stacktrace: { frames: [{ function: "handleRequest", lineno: 12 }] },
    },
    { type: "AggregateError", value: "database unavailable" },
  ]);
  expect(JSON.stringify(event)).not.toContain("private-note");
});

it("retains matching safe Worker debug images without exporting private paths", () => {
  const event = createEventFilter()({
    type: undefined,
    debug_meta: { images: [
      { type: "sourcemap", code_file: "./worker.js", debug_id: requestId },
      { type: "sourcemap", code_file: "/dist/worker-release/worker.js", debug_id: requestId },
      { type: "sourcemap", code_file: "https://example.com/private/worker.js", debug_id: requestId },
    ] },
    exception: { values: [{ stacktrace: { frames: [
      { filename: "./worker.js", abs_path: "./worker.js", lineno: 12, colno: 4 },
    ] } }] },
  });
  expect(event?.debug_meta?.images).toHaveLength(2);
  expect(event?.exception?.values?.[0]?.stacktrace?.frames?.[0]?.abs_path).toBe("./worker.js");
  expect(JSON.stringify(event)).not.toContain("private");
});

it("groups response failures by safe route and HTTP status", () => {
  const event = createEventFilter()({
    type: undefined,
    tags: { source: "response", route: "/v2/tweet-preview", http_status: "502", secret: "private" },
    exception: { values: [{ value: "Worker returned HTTP 502" }] },
  });
  expect(event?.fingerprint).toEqual(["worker-response", "/v2/tweet-preview", "502"]);
  expect(event?.tags?.http_status).toBe("502");
  expect(event?.exception?.values?.[0]?.value).toBe("Worker returned HTTP 502");
  expect(JSON.stringify(event)).not.toContain("private");
});

it("captures only static route labels, method and validated inbound trace IDs", () => {
  const trace = "a".repeat(32);
  const context = requestDiagnostics(
    new Request("https://jardim.migos.club/v2/private-note?token=secret", {
      headers: { traceparent: `00-${trace}-${"b".repeat(16)}-01` },
    }),
  );
  expect(context).toEqual({ route: "/v2/*", method: "GET", trace_id: trace });
  const capture = vi.fn();
  createFailureReporter(capture)("request", new Error("private"), requestId, context);
  expect(capture).toHaveBeenCalledWith(expect.any(Error), {
    tags: { source: "request", request_id: requestId, ...context },
  });
  const event = createEventFilter()({
    type: undefined,
    tags: { source: "request", ...context, secret: "private" },
  });
  expect(event?.tags).toMatchObject(context);
  expect(JSON.stringify(event)).not.toContain("private");
});
