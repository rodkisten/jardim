type Operation =
  | 'garden.parse'
  | 'dexie.query'
  | 'memory.open'
  | 'timeline.render'
  | 'garden.mount'
  | 'media.load'
  | 'preview.fetch'
  | 'route.preload'
  | 'editor.input';

let count = 0;
let windowStart = 0;

function report(operation: Operation, start: number, failed: boolean, sampled = false) {
  try {
    const raw = import.meta.env.VITE_RUSTRAK_DSN;
    if (!import.meta.env.PROD || !raw || (!sampled && Math.random() >= 0.1)) return;
    const dsn = new URL(raw);
    if (
      dsn.origin !== 'https://errors.migos.club' ||
      dsn.pathname !== '/2' ||
      !dsn.username ||
      dsn.password
    )
      return;
    const now = Date.now();
    if (now - windowStart >= 60_000) {
      count = 0;
      windowStart = now;
    }
    if (count >= 20) return;
    count++;
    const id = crypto.randomUUID().replaceAll('-', '');
    const traceId = crypto.randomUUID().replaceAll('-', '');
    const spanId = crypto.randomUUID().replaceAll('-', '').slice(0, 16);
    const payload = JSON.stringify({
      event_id: id,
      type: 'transaction',
      transaction: operation,
      start_timestamp: (performance.timeOrigin + start) / 1000,
      timestamp: (performance.timeOrigin + performance.now()) / 1000,
      platform: 'javascript',
      environment: 'production',
      release: /^[a-f0-9]{40}$/.test(import.meta.env.VITE_APP_RELEASE ?? '')
        ? import.meta.env.VITE_APP_RELEASE
        : undefined,
      contexts: {
        trace: {
          trace_id: traceId,
          span_id: spanId,
          op: 'ui.task',
          status: failed ? 'internal_error' : 'ok',
        },
      },
      spans: [],
    });
    const envelope =
      [
        JSON.stringify({ event_id: id, dsn: raw }),
        JSON.stringify({ type: 'transaction', length: new TextEncoder().encode(payload).length }),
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

export async function measureAsync<T>(operation: Operation, run: () => Promise<T>): Promise<T> {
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
