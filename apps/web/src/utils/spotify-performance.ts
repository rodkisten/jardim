import { reportDuration } from "../app/observability/performance";

// Client-side targets, not measured production baselines. All names are static.
export const spotifyBudgets = {
  "request.queue": 250,
  "request.network": 3000,
  "preview.queue": 250,
  "preview.network": 3000,
  "artwork.ready": 1500,
  "navigation.ready": 500,
  "playlist.page": 2500,
} as const;

type TimedMetric = keyof typeof spotifyBudgets;
type Counter =
  | "request.join" | "request.new" | "request.offline" | "request.cooldown"
  | "request.oauth" | "request.rate_limit" | "request.error"
  | "preview.memory" | "preview.disk" | "preview.miss" | "preview.stale"
  | "preview.join" | "preview.new" | "preview.blocked" | "preview.error" | "preview.rate_limit"
  | "track.hit" | "track.miss" | "playlist.hit" | "playlist.miss"
  | "artwork.error" | "artwork.recovery" | "artwork.fallback";

type Metric = TimedMetric | Counter;
type Sample = { count: number; errors: number; overBudget: number; recent: number[] };
const samples = new Map<Metric, Sample>();
const windowSize = 128;

function getSample(metric: Metric) {
  let sample = samples.get(metric);
  if (!sample) {
    sample = { count: 0, errors: 0, overBudget: 0, recent: [] };
    samples.set(metric, sample);
  }
  return sample;
}

export function spotifyCount(metric: Counter) {
  getSample(metric).count++;
  // Counters can be frequent; leave room for other observability operations.
  if (Math.random() < 0.02) reportDuration("spotify." + metric, performance.now(), false, true);
}

export function spotifyTiming(metric: TimedMetric, start: number, failed = false) {
  const elapsed = Math.max(0, performance.now() - start);
  const sample = getSample(metric);
  sample.count++;
  if (failed) sample.errors++;
  const over = elapsed > spotifyBudgets[metric];
  if (over) sample.overBudget++;
  if (sample.recent.length >= windowSize) sample.recent.shift();
  sample.recent.push(elapsed);
  reportDuration("spotify." + metric + (over ? ".over_budget" : ""), start, failed);
}

export async function measureSpotify<T>(metric: TimedMetric, run: () => Promise<T>) {
  const start = performance.now();
  let failed = true;
  try {
    const result = await run();
    failed = false;
    return result;
  } finally {
    spotifyTiming(metric, start, failed);
  }
}

export function spotifyPerformanceSnapshot() {
  return Object.fromEntries([...samples].map(([metric, sample]) => {
    const sorted = [...sample.recent].sort((a, b) => a - b);
    const percentile = (p: number) => sorted.length
      ? Math.round(sorted[Math.ceil(sorted.length * p) - 1]!)
      : null;
    return [metric, {
      count: sample.count, errors: sample.errors, overBudget: sample.overBudget,
      sampleSize: sorted.length, p50: percentile(0.5), p95: percentile(0.95),
    }];
  }));
}

// Ephemeral navigation correlation. Never transmit URLs, IDs or route parameters.
let navigation: { path: string; start: number } | undefined;
export function startSpotifyNavigation(path: string) {
  navigation = { path, start: performance.now() };
}

export function finishSpotifyNavigation(path: string) {
  if (navigation?.path !== path) return;
  const start = navigation.start;
  navigation = undefined;
  if (performance.now() - start <= 30_000) spotifyTiming("navigation.ready", start);
}
