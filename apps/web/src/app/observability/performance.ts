import * as Sentry from "@sentry/react";

type Operation =
  | "garden.parse"
  | "dexie.query"
  | "memory.open"
  | "timeline.render"
  | "garden.mount"
  | "media.load"
  | "preview.fetch"
  | "route.preload"
  | "editor.input";

let count = 0;
let windowStart = 0;
let dsnValid: boolean | null = null;

function canReport(): boolean {
  if (dsnValid !== null) return dsnValid;
  try {
    const raw = import.meta.env.VITE_RUSTRAK_DSN;
    if (!import.meta.env.PROD || !raw) {
      dsnValid = false;
      return false;
    }
    const dsn = new URL(raw);
    dsnValid =
      dsn.origin === "https://errors.migos.club" &&
      dsn.pathname === "/2" &&
      Boolean(dsn.username) &&
      !dsn.password;
    return dsnValid;
  } catch {
    dsnValid = false;
    return false;
  }
}

function report(
  operation: Operation,
  start: number,
  failed: boolean,
  sampled = false,
) {
  try {
    if ((!sampled && Math.random() >= 0.1) || !canReport()) return;

    const now = Date.now();
    if (now - windowStart >= 60_000) {
      count = 0;
      windowStart = now;
    }
    if (count >= 20) return;
    count++;

    const span = Sentry.startInactiveSpan({
      name: operation,
      op: "ui.task",
      forceTransaction: true,
      startTime: (performance.timeOrigin + start) / 1000,
    });
    span?.setStatus({ code: failed ? 2 : 1 });
    span?.end((performance.timeOrigin + performance.now()) / 1000);
  } catch {
    // Never interfere with the measured operation.
  }
}

export function measureSync<T>(operation: Operation, run: () => T): T {
  const start = performance.now();
  let failed = true;
  try {
    const result = run();
    failed = false;
    return result;
  } finally {
    report(operation, start, failed);
  }
}

export async function measureAsync<T>(
  operation: Operation,
  run: () => Promise<T>,
): Promise<T> {
  const start = performance.now();
  let failed = true;
  try {
    const result = await run();
    failed = false;
    return result;
  } finally {
    report(operation, start, failed);
  }
}

export function reportDuration(
  operation: Operation,
  start: number,
  failed = false,
  sampled = false,
) {
  report(operation, start, failed, sampled);
}
