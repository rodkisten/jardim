const counters = {
  hits: 0,
  misses: 0,
  networkRequests: 0,
  networkSuccesses: 0,
  networkFailures: 0,
  networkAborts: 0,
  networkDurationMs: 0,
  preloadStarted: 0,
  preloadCompleted: 0,
  preloadCancelled: 0,
  preloadFailed: 0,
  preloadConsumed: 0,
};

type Counter = keyof typeof counters;

const prefetched = new Set<string>();

export function recordPreviewMetric(name: Counter, amount = 1): void {
  counters[name] += amount;
}

export function rememberPrefetched(key: string): void {
  prefetched.delete(key);
  prefetched.add(key);

  if (prefetched.size <= 128) return;

  const oldest = prefetched.values().next();

  if (!oldest.done) {
    prefetched.delete(oldest.value);
  }
}

export function consumePrefetched(key: string): void {
  if (prefetched.delete(key)) {
    recordPreviewMetric("preloadConsumed");
  }
}

export function getGitHubPreviewMetrics() {
  const accesses = counters.hits + counters.misses;

  const finished =
    counters.networkSuccesses +
    counters.networkFailures +
    counters.networkAborts;

  return {
    ...counters,
    hitRate: accesses ? counters.hits / accesses : 0,
    meanNetworkMs: finished ? counters.networkDurationMs / finished : 0,
    pendingPrefetchedKeys: prefetched.size,
  };
}

export function resetGitHubPreviewMetrics(): void {
  for (const key of Object.keys(counters) as Counter[]) {
    counters[key] = 0;
  }

  prefetched.clear();
}
