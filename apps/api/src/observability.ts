type Failure = "request" | "metadata" | "spotify" | "session";

let windowStart = 0;
let sent = 0;

export async function reportFailure(
  env: Env & { RUSTRAK_DSN?: string; APP_RELEASE?: string },
  source: Failure,
  requestId?: string,
) {
  try {
    if (!env.RUSTRAK_DSN) return;
    const dsn = new URL(env.RUSTRAK_DSN);
    if (
      dsn.origin !== "https://errors.migos.club" ||
      dsn.pathname !== "/2" ||
      !dsn.username ||
      dsn.password
    )
      return;
    const now = Date.now();
    if (now - windowStart >= 60_000) {
      windowStart = now;
      sent = 0;
    }
    if (sent >= 10) return;
    sent++;
    const eventId = crypto.randomUUID().replaceAll("-", "");
    const payload = JSON.stringify({
      event_id: eventId,
      timestamp: new Date(now).toISOString(),
      platform: "javascript",
      level: "error",
      environment: "production",
      release: /^[a-f0-9]{40}$/.test(env.APP_RELEASE ?? "")
        ? env.APP_RELEASE
        : undefined,
      message: "Worker failure: " + source,
      fingerprint: ["worker", source],
      tags: { runtime: "cloudflare-worker", source, request_id: requestId },
    });
    const body = [
      JSON.stringify({ event_id: eventId, dsn: env.RUSTRAK_DSN }),
      JSON.stringify({
        type: "event",
        length: new TextEncoder().encode(payload).length,
      }),
      payload,
    ].join("\n");
    const endpoint = new URL("/api/2/envelope/", dsn.origin);
    endpoint.searchParams.set("sentry_key", dsn.username);
    endpoint.searchParams.set("sentry_version", "7");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) console.warn("rustrak.delivery_failed", response.status);
  } catch {
    // Telemetry must never interrupt requests or scheduled jobs.
    console.warn("rustrak.delivery_failed");
  }
}
