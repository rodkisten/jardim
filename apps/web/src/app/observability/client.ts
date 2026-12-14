import * as Sentry from "@sentry/react";
import { safeStackFrames } from "./stack";

type ErrorSource = "react" | "window" | "promise" | "diary.publish";
export type PublicationStage = "flushDraft" | "saveComposer" | "prepareMemoryInput" | "db.plant" | "clearComposer" | "onPublished";

const ALLOWED_ERRORS = new Set([
  "Error",
  "TypeError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "URIError",
  "AggregateError",
  "NotFoundError",
  "InvalidStateError",
  "TransactionInactiveError",
  "AbortError",
  "QuotaExceededError",
  "DataError",
  "ConstraintError",
  "DatabaseClosedError",
  "SchemaError",
]);

const recent = new Map<string, number>();
let sent = 0;
let windowStart = 0;
let initialized = false;

/**
 * Sanitiza a mensagem de erro para evitar vazamento de PII (tokens, e-mails, URLs dinâmicas)
 * e limita o tamanho do payload.
 */
function sanitizeMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";

  if (!raw) return "Unknown error";

  return raw
    .replace(/https?:\/\/[^\s]+/gi, "[URL]")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[UUID]")
    .replace(/\b\d{4,}\b/g, "[NUM]")
    .slice(0, 200);
}

export function captureError(error: unknown, source: ErrorSource, stage?: PublicationStage) {
  if (!initialized) return;

  try {
    const name =
      error instanceof Error && ALLOWED_ERRORS.has(error.name)
        ? error.name
        : "Error";

    const message = source === "diary.publish" ? `${name} during ${stage ?? "unknown"}` : sanitizeMessage(error);
    const frames = safeStackFrames(error, window.location.origin);

    // O Sentry espera os frames em ordem reversa (o último item é o ponto exato da falha).
    const top = frames.at(-1);
    const fingerprint = [
      source,
      stage ?? "",
      name,
      top?.filename ?? "unknown",
      top?.lineno ?? 0,
      top?.colno ?? 0,
    ].join(":");

    const now = Date.now();
    if (now - (recent.get(fingerprint) ?? 0) < 10_000) return;

    if (now - windowStart >= 60_000) {
      windowStart = now;
      sent = 0;
    }
    if (sent >= 10) return;

    if (recent.size >= 200) {
      const oldestKey = recent.keys().next().value;
      if (oldestKey) recent.delete(oldestKey);
    }
    recent.set(fingerprint, now);
    sent++;

    Sentry.captureEvent({
      level: "error",
      message: `${name} (${source}): ${message}`,
      fingerprint: [fingerprint],
      tags: { service: "jardim-web", source, ...(stage ? { stage, feature: "diary", operation: "publish" } : {}) },
      exception: {
        values: [
          {
            type: name,
            value: message,
            stacktrace: {
              frames,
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
    ) {
      return;
    }

    const release = import.meta.env.VITE_APP_RELEASE ?? "";

    Sentry.init({
      dsn: raw,
      defaultIntegrations: false,
      integrations: [],
      maxBreadcrumbs: 0,
      environment: "production",
      release: /^[a-f0-9]{40}$/.test(release) ? release : undefined,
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
          tags: event.tags ? Object.fromEntries(Object.entries(event.tags).filter(([key]) => ["service", "source", "stage", "feature", "operation"].includes(key))) : undefined,
          exception: event.exception,
          debug_meta: event.debug_meta,
        };
      },
    });

    initialized = true;

    window.addEventListener("error", (event) => {
      // Ignora falhas de carregamento de recursos (<img>, <script>) ou scripts cross-origin sem CORS
      if (!event.error) return;
      captureError(event.error, "window");
    });

    window.addEventListener("unhandledrejection", (event) => {
      captureError(event.reason, "promise");
    });
  } catch {
    // Invalid configuration must not prevent startup.
  }
}
