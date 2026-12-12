import * as Sentry from "@sentry/react";
import { safeStackFrames } from "./stack";

type ErrorSource = "react" | "window" | "promise";

const recent = new Map<string, number>();
let sent = 0;
let windowStart = 0;
let initialized = false;

export function captureError(error: unknown, source: ErrorSource) {
  if (!initialized) return;
  try {
    const allowed = [
      "Error",
      "TypeError",
      "RangeError",
      "ReferenceError",
      "SyntaxError",
      "URIError",
      "AggregateError",
    ];
    const name =
      error instanceof Error && allowed.includes(error.name)
        ? error.name
        : "Error";
    const frames = safeStackFrames(error, window.location.origin);
    const top = frames.at(-1);
    const fingerprint = [
      source,
      name,
      top?.filename,
      top?.lineno,
      top?.colno,
    ].join(":");
    const now = Date.now();
    if (now - (recent.get(fingerprint) ?? 0) < 10_000) return;
    if (now - windowStart >= 60_000) {
      windowStart = now;
      sent = 0;
    }
    if (sent >= 10) return;
    if (recent.size >= 200) recent.delete(recent.keys().next().value!);
    recent.set(fingerprint, now);
    sent++;
    Sentry.captureEvent({
      level: "error",
      message: name + " (" + source + ")",
      fingerprint: [fingerprint],
      exception: {
        values: [
          {
            type: name,
            stacktrace: {
              frames: frames.map((frame) => ({
                ...frame,
                filename: window.location.origin + frame.filename,
              })),
            },
          },
        ],
      },
    });
  } catch {
    // Reporting must never interrupt the application.
  }
}

export function initializeErrorReporting() {
  if (initialized || !import.meta.env.PROD) return;
  try {
    const raw = import.meta.env.VITE_RUSTRAK_DSN;
    if (!raw) return;
    const dsn = new URL(raw);
    if (
      dsn.origin !== "https://errors.migos.club" ||
      dsn.pathname !== "/2" ||
      !dsn.username ||
      dsn.password
    )
      return;
    Sentry.init({
      dsn: raw,
      defaultIntegrations: false,
      integrations: [],
      maxBreadcrumbs: 0,
      tracesSampleRate: 1,
      tracePropagationTargets: [],
      beforeSendTransaction(event) {
        return {
          type: event.type,
          event_id: event.event_id,
          transaction: event.transaction,
          timestamp: event.timestamp,
          start_timestamp: event.start_timestamp,
          contexts: { trace: event.contexts?.trace },
          spans: [],
          environment: "production",
          release: event.release,
        };
      },
      environment: "production",
      release: /^[a-f0-9]{40}$/.test(import.meta.env.VITE_APP_RELEASE ?? "")
        ? import.meta.env.VITE_APP_RELEASE
        : undefined,
      beforeSend(event) {
        return {
          type: event.type,
          event_id: event.event_id,
          timestamp: event.timestamp,
          platform: "javascript",
          environment: "production",
          release: event.release,
          level: event.level,
          message: event.message,
          fingerprint: event.fingerprint,
          exception: event.exception,
          debug_meta: event.debug_meta,
        };
      },
    });
    initialized = true;
    window.addEventListener("error", (event) =>
      captureError(event.error, "window"),
    );
    window.addEventListener("unhandledrejection", (event) =>
      captureError(event.reason, "promise"),
    );
  } catch {
    // Invalid configuration must not prevent startup.
  }
}
