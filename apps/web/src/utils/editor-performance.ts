export type PerformanceSample = { name: string; duration: number; at: number };

const samples: PerformanceSample[] = [];
const listeners = new Set<() => void>();
let snapshot: readonly PerformanceSample[] = [];
const LIMIT = 200;

export function recordPerformance(name: string, started: number) {
  samples.push({
    name,
    duration: Math.max(0, performance.now() - started),
    at: Date.now(),
  });
  if (samples.length > LIMIT) samples.shift();
  snapshot = [...samples];
  for (const listener of listeners) listener();
}

export async function measureAsync<T>(
  name: string,
  run: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  try {
    return await run();
  } finally {
    recordPerformance(name, started);
  }
}

export function subscribePerformance(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPerformanceSamples() {
  return snapshot;
}

export function clearPerformanceSamples() {
  samples.length = 0;
  snapshot = [];
  for (const listener of listeners) listener();
}

let lastInputSample = -Infinity;
export function beginInputSample(): number | undefined {
  if (!listeners.size) return;
  const now = performance.now();
  if (now - lastInputSample < 250) return;
  lastInputSample = now;
  return now;
}

export function endInputSample(started: number | undefined) {
  if (started === undefined) return;
  const ended = performance.now();
  setTimeout(() => {
    if (!listeners.size) return;
    samples.push({
      name: "codemirror.callback",
      duration: ended - started,
      at: Date.now(),
    });
    if (samples.length > LIMIT) samples.shift();
    snapshot = [...samples];
    for (const listener of listeners) listener();
  }, 0);
}
