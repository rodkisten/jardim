interface CacheEntry {
  value: unknown;
  bytes: number;
  expiresAt: number;
}

interface CacheOptions {
  maxBytes: number;
  maxEntries: number;
  now?: () => number;
}

export class GitHubPreviewCache {
  private readonly entries = new Map<string, CacheEntry>();

  private bytes = 0;

  private readonly maxBytes: number;
  private readonly maxEntries: number;
  private readonly now: () => number;

  constructor(options: CacheOptions) {
    this.maxBytes = options.maxBytes;
    this.maxEntries = options.maxEntries;
    this.now = options.now ?? Date.now;
  }

  get<T>(key: string): T | undefined {
    const entry = this.entries.get(key);

    if (!entry) return undefined;

    if (entry.expiresAt <= this.now()) {
      this.delete(key);
      return undefined;
    }

    this.entries.delete(key);
    this.entries.set(key, entry);

    return entry.value as T;
  }

  set(key: string, value: unknown, ttlMs: number): boolean {
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      return false;
    }

    const serialized = JSON.stringify(value);

    if (serialized === undefined) return false;

    const bytes = (serialized.length + key.length) * 2;

    if (bytes > this.maxBytes) return false;

    if (this.maxEntries <= 0) return false;

    this.delete(key);
    this.pruneExpired();

    this.entries.set(key, {
      value,
      bytes,
      expiresAt: this.now() + ttlMs,
    });

    this.bytes += bytes;
    this.evict();

    return true;
  }

  delete(key: string): boolean {
    const entry = this.entries.get(key);

    if (!entry) return false;

    this.bytes -= entry.bytes;
    return this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
    this.bytes = 0;
  }

  stats() {
    this.pruneExpired();

    return {
      entries: this.entries.size,
      bytes: this.bytes,
      maxBytes: this.maxBytes,
      maxEntries: this.maxEntries,
    };
  }

  private pruneExpired(): void {
    const now = this.now();

    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) {
        this.delete(key);
      }
    }
  }

  private evict(): void {
    while (this.bytes > this.maxBytes || this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();

      if (oldest.done) break;

      this.delete(oldest.value);
    }
  }
}
