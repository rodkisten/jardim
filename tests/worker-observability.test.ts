import { afterEach, expect, it, vi } from "vitest";
import { reportFailure } from "../apps/api/src/observability";

const env = {
  RUSTRAK_DSN: "https://test-key@errors.migos.club/2",
  APP_RELEASE: "a".repeat(40),
} as Parameters<typeof reportFailure>[0];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("sends a minimal envelope with release and request correlation", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", transport);
  await reportFailure(env, "request", "test-request");
  const [url, init] = transport.mock.calls[0];
  expect(String(url)).toBe(
    "https://errors.migos.club/api/2/envelope/?sentry_key=test-key&sentry_version=7",
  );
  const [, item, body] = String(init?.body).split("\n");
  expect(JSON.parse(item).length).toBe(new TextEncoder().encode(body).length);
  expect(JSON.parse(body)).toMatchObject({
    release: "a".repeat(40),
    fingerprint: ["worker", "request"],
    tags: { runtime: "cloudflare-worker", request_id: "test-request" },
  });
  expect(JSON.parse(body)).not.toHaveProperty("request");
});

it("rejects unexpected ingestion destinations", async () => {
  const transport = vi.fn();
  vi.stubGlobal("fetch", transport);
  await reportFailure(
    { ...env, RUSTRAK_DSN: "https://key@example.com/2" },
    "request",
  );
  expect(transport).not.toHaveBeenCalled();
});

it("isolates HTTP and network failures", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new Error("private")),
  );
  await reportFailure(env, "metadata");
  await reportFailure(env, "spotify");
  expect(warn.mock.calls).toEqual([
    ["rustrak.delivery_failed", 503],
    ["rustrak.delivery_failed"],
  ]);
});
