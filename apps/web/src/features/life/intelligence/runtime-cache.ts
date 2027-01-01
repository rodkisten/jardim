import type { Evidence } from "./foundation";
import type { ModelDescriptor } from "./model-registry";
import type { RuntimeBudget } from "./runtime-capabilities";

export function runtimeCacheKey(model: ModelDescriptor, evidence: Evidence) {
  // Include exact source text as a collision guard; never persist or log keys.
  return JSON.stringify([
    model.id,
    model.version,
    model.dimensions,
    evidence.entryId,
    evidence.fingerprint,
    evidence.source,
    evidence.path,
    evidence.offset,
    evidence.text,
  ]);
}

type Row = { entryId: string; values: number[]; bytes: number };

export class RuntimeCache {
  private readonly rows = new Map<string, Row>();
  private used = 0;

  constructor(private readonly budget: RuntimeBudget) {}

  get stats() {
    return { entries: this.rows.size, estimatedBytes: this.used };
  }

  get(key: string) {
    const row = this.rows.get(key);
    if (!row) return undefined;
    this.rows.delete(key);
    this.rows.set(key, row);
    return [...row.values];
  }

  private remove(key: string) {
    const row = this.rows.get(key);
    if (!row) return;
    this.used -= row.bytes;
    this.rows.delete(key);
  }

  put(key: string, entryId: string, values: number[]) {
    const bytes = key.length * 2 + values.length * 8 + 128;
    if (bytes > this.budget.cacheBytes) return;
    this.remove(key);
    while (
      this.used + bytes > this.budget.cacheBytes ||
      this.rows.size >= this.budget.maxCacheEntries
    ) {
      const oldest = this.rows.keys().next().value;
      if (oldest === undefined) return;
      this.remove(oldest);
    }
    this.rows.set(key, { entryId, values: [...values], bytes });
    this.used += bytes;
  }

  forget(entryId: string) {
    for (const [key, row] of this.rows) {
      if (row.entryId === entryId) this.remove(key);
    }
  }

  clear() {
    this.rows.clear();
    this.used = 0;
  }
}
