export const symbolPolicy = {
  maxEntries: 64,
  maxCacheBytes: 4 * 1024 * 1024,
  maxSourceBytes: 512 * 1024,
  maxPending: 16,
  timeoutMs: 15_000,
  idleMs: 60_000,
} as const;

export function symbolCacheKey(filename: string, contents: string): string {
  return JSON.stringify([filename, contents]);
}

export function estimateSymbolBytes(key: string, value: unknown): number {
  return (key.length + JSON.stringify(value).length) * 2;
}

export function supportsSymbolSource(contents: string): boolean {
  return (
    new TextEncoder().encode(contents).length <= symbolPolicy.maxSourceBytes
  );
}
