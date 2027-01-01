import { evidenceSchema, type Evidence } from "./foundation";
import { SyntheticVectorProvider, validateVector } from "./model-registry";
import type { Projection } from "./projection";
import { normalizeL2, normalizedDot, topK } from "./vector-engine";

type VectorRow = { partIndex: number; values: number[] };
type CacheEntry = { signature: string; rows: VectorRow[] };
type VectorHit = { id: string; score: number; evidence: Evidence };

// Per-worker only. No shared cache, persistence, network or model download.
// Limit both the number of cached entries and fragments per entry.
const maxEntries = 10000;
const maxFragments = 16;

export class SyntheticVectorSearch {
  private readonly provider = new SyntheticVectorProvider();
  private readonly cache = new Map<string, CacheEntry>();

  remove(id: string) {
    this.cache.delete(id);
  }

  clear() {
    this.cache.clear();
  }

  get cachedEntries() {
    return this.cache.size;
  }

  private vector(text: string) {
    return normalizeL2(
      validateVector(this.provider.model, this.provider.embed(text)),
    );
  }

  private rows(item: Projection) {
    const cached = this.cache.get(item.id);
    if (cached?.signature === item.signature) return cached.rows;
    const rows = item.parts
      .slice(0, maxFragments)
      .flatMap((part, partIndex) => {
        const values = this.vector(part.text);
        return values.some(Boolean) ? [{ partIndex, values }] : [];
      });
    this.remove(item.id);
    if (this.cache.size >= maxEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.remove(oldest);
    }
    this.cache.set(item.id, { signature: item.signature, rows });
    return rows;
  }

  private best(item: Projection, query: number[]): VectorHit | undefined {
    let score = 0;
    let best: VectorRow | undefined;
    for (const row of this.rows(item)) {
      const similarity = normalizedDot(row.values, query);
      if (similarity > score) {
        score = similarity;
        best = row;
      }
    }
    if (!best) return undefined;
    return {
      id: item.id,
      score,
      evidence: evidenceSchema.parse({
        ...item.parts[best.partIndex],
        entryId: item.id,
        fingerprint: item.fingerprint,
      }),
    };
  }

  search(
    items: Iterable<Projection>,
    text: string,
    limit: number,
    anchorId?: string,
  ) {
    const query = this.vector(text);
    if (!query.some(Boolean)) return [];
    const hits: VectorHit[] = [];
    for (const item of items) {
      if (item.id === anchorId) continue;
      const hit = this.best(item, query);
      if (hit) hits.push(hit);
    }
    return topK(hits, limit);
  }
}
