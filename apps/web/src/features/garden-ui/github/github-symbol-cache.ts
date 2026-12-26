interface Entry<T> {
  value: T;
  bytes: number;
}

export class SymbolCache<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private bytes = 0;

  private readonly maxEntries: number;
  private readonly maxBytes: number;

  constructor(maxEntries: number, maxBytes: number) {
    this.maxEntries = maxEntries;
    this.maxBytes = maxBytes;
  }

  get(key: string): T | undefined {
    const entry = this.entries.get(key);

    if (!entry) return undefined;

    this.entries.delete(key);
    this.entries.set(key, entry);

    return entry.value;
  }

  set(key: string, value: T, bytes: number): void {
    if (!Number.isFinite(bytes) || bytes < 0) return;
    if (bytes > this.maxBytes || this.maxEntries < 1) return;

    this.delete(key);
    this.entries.set(key, { value, bytes });
    this.bytes += bytes;

    while (this.entries.size > this.maxEntries || this.bytes > this.maxBytes) {
      const oldest = this.entries.keys().next().value;

      if (oldest === undefined) break;

      this.delete(oldest);
    }
  }

  delete(key: string): void {
    const entry = this.entries.get(key);

    if (!entry) return;

    this.bytes -= entry.bytes;
    this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
    this.bytes = 0;
  }

  stats() {
    return {
      entries: this.entries.size,
      bytes: this.bytes,
    };
  }
}
