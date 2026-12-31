const counters = {
  hits: 0,
  misses: 0,
  deduplicated: 0,
  workerStarts: 0,
  workerStops: 0,
  completed: 0,
  failed: 0,
  cancelled: 0,
  parseDurationMs: 0,
};

export function recordSymbolMetric(
  name: keyof typeof counters,
  amount = 1,
): void {
  counters[name] += amount;
}

export function getSymbolMetrics() {
  return {
    ...counters,
    meanParseMs: counters.completed
      ? counters.parseDurationMs / counters.completed
      : 0,
  };
}
