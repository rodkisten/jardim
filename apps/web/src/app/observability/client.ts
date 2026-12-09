import { safeStackFrames } from './stack';

type ErrorSource = 'react' | 'window' | 'promise';

const recent = new Map<string, number>();
let sent = 0;
let windowStart = 0;

export function captureError(error: unknown, source: ErrorSource) {
  try {
    const raw = import.meta.env.VITE_RUSTRAK_DSN;
    if (!raw || !import.meta.env.PROD) return;
    const dsn = new URL(raw);
    if (
      dsn.protocol !== 'https:' ||
      dsn.hostname !== 'errors.migos.club' ||
      !dsn.username ||
      dsn.password ||
      dsn.port ||
      dsn.pathname !== '/2'
    )
      return;
    // Never send arbitrary exception messages, URLs, user content or stack arguments.
    const allowed = [
      'Error',
      'TypeError',
      'RangeError',
      'ReferenceError',
      'SyntaxError',
      'URIError',
      'AggregateError',
    ];
    const name = error instanceof Error && allowed.includes(error.name) ? error.name : 'Error';
    const now = Date.now();
    const frames = safeStackFrames(error, window.location.origin);
    const top = frames.at(-1);
    const fingerprint = [source, name, top?.filename, top?.lineno, top?.colno].join(':');
    if (recent.size >= 200) recent.delete(recent.keys().next().value!);
    if (now - (recent.get(fingerprint) ?? 0) < 10_000) return;
    if (now - windowStart >= 60_000) {
      windowStart = now;
      sent = 0;
    }
    if (sent >= 10) return;
    recent.set(fingerprint, now);
    sent++;
    const eventId = crypto.randomUUID().replaceAll('-', '');
    const payload = JSON.stringify({
      event_id: eventId,
      timestamp: new Date(now).toISOString(),
      platform: 'javascript',
      level: 'error',
      environment: 'production',
      release: /^[a-f0-9]{40}$/.test(import.meta.env.VITE_APP_RELEASE ?? '')
        ? import.meta.env.VITE_APP_RELEASE
        : undefined,
      message: name + ' (' + source + ')',
      tags: { source },
      exception: frames.length ? { values: [{ type: name, stacktrace: { frames } }] } : undefined,
      fingerprint: [fingerprint],
    });
    const envelope =
      [
        JSON.stringify({ event_id: eventId, dsn: raw }),
        JSON.stringify({ type: 'event', length: new TextEncoder().encode(payload).length }),
        payload,
      ].join('\n') + '\n';
    const endpoint = new URL('/api/2/envelope/', dsn.origin);
    endpoint.searchParams.set('sentry_key', dsn.username);
    endpoint.searchParams.set('sentry_version', '7');
    void fetch(endpoint, {
      method: 'POST',
      body: envelope,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      credentials: 'omit',
      redirect: 'error',
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Observability must never break the application.
  }
}

let initialized = false;
export function initializeErrorReporting() {
  if (initialized) return;
  initialized = true;
  window.addEventListener('error', (event) => captureError(event.error, 'window'));
  window.addEventListener('unhandledrejection', (event) => captureError(event.reason, 'promise'));
}
