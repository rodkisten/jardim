import { describe, expect, it } from "vitest";
import type { LifeEntry } from "@rodkisten/jardim-contracts/life";
import {
  getLocalModel,
  SyntheticVectorProvider,
  syntheticModel,
  validateVector,
} from "../apps/web/src/features/life/intelligence/model-registry";
import {
  cosineSimilarity,
  normalizeL2,
  topK,
} from "../apps/web/src/features/life/intelligence/vector-engine";
import { OfflineLifeSearch } from "../apps/web/src/features/life/intelligence/offline-search";
import { projectEntry } from "../apps/web/src/features/life/intelligence/projection";
import { SyntheticVectorSearch } from "../apps/web/src/features/life/intelligence/synthetic-search";
import { createWorkerEngine } from "../apps/web/src/features/life/intelligence/worker-engine";
import { searchSnapshot } from "../apps/web/src/features/life/intelligence/search-snapshot";

function memory(index: number, title: string): LifeEntry {
  return {
    id: "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
    kind: "event",
    title,
    original: "",
    narrative: "",
    temporal: { precision: "unknown", value: "", end: "", approximate: false },
    createdAt: 0,
    updatedAt: 0,
  };
}

const query = { text: "voyage", limit: 10, mode: "synthetic-hybrid" } as const;

describe("LIFE.INTEL synthetic vector foundation", () => {
  it("registers only a versioned synthetic provider and validates output", () => {
    const provider = new SyntheticVectorProvider();
    const output = provider.embed("Viagem");
    expect(getLocalModel(provider.model.id)).toEqual(syntheticModel);
    expect(getLocalModel("real-model")).toBeUndefined();
    expect(validateVector(syntheticModel, output)).toHaveLength(8);
    expect(() =>
      validateVector(syntheticModel, { ...output, version: "2" }),
    ).toThrow();
    expect(() =>
      validateVector(syntheticModel, { ...output, values: [1] }),
    ).toThrow();
    expect(() =>
      validateVector(syntheticModel, {
        ...output,
        values: Array(8).fill(Infinity),
      }),
    ).toThrow();
  });

  it("normalizes extreme vectors, rejects nonfinite inputs and handles zero", () => {
    expect(normalizeL2([3, 4])).toEqual([0.6, 0.8]);
    expect(normalizeL2([0, 0])).toEqual([0, 0]);
    expect(cosineSimilarity([1e308, 1e308], [1e-308, 1e-308])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [-1, 0])).toBe(-1);
    expect(cosineSimilarity([0, 0], [1, 0])).toBe(0);
    expect(() => normalizeL2([NaN])).toThrow();
    expect(() => cosineSimilarity([1], [1, 2])).toThrow();
    expect(
      topK(
        [
          { id: "b", score: 1 },
          { id: "a", score: 1 },
          { id: "c", score: NaN },
        ],
        1,
      ),
    ).toEqual([{ id: "a", score: 1 }]);
  });
});

describe("LIFE.INTEL synthetic vector lifecycle", () => {
  it("keeps lexical default and returns labeled evidence in opt-in hybrid", () => {
    const index = new OfflineLifeSearch();
    const entry = memory(0, "Viagem");
    index.reconcile([entry, memory(1, "Comida")], []);
    expect(index.search({ text: "voyage" })).toEqual([]);
    const hits = index.search(query);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      entryId: entry.id,
      mode: "synthetic-hybrid",
      syntheticVectorScore: 1,
      evidence: [{ text: "Viagem", entryId: entry.id }],
    });
    expect(index.search({ ...query, text: "unknown" })).toEqual([]);
    expect(index.search({ ...query, anchorId: entry.id })).toEqual([]);
    expect(
      index.search({ ...query, text: "viagem" })[0]?.evidence,
    ).toHaveLength(1);
    index.reconcile([{ ...entry, title: "Música" }], []);
    expect(index.search(query)).toEqual([]);
    expect(index.search({ ...query, text: "music" })).toHaveLength(1);
    index.reconcile([], []);
    expect(index.search({ ...query, text: "music" })).toEqual([]);
  });

  it("keeps cache local and compares exact signatures, clearing on deletion", () => {
    const first = new SyntheticVectorSearch();
    const second = new SyntheticVectorSearch();
    const entry = memory(0, "Viagem");
    const original = projectEntry(entry, new Map());
    expect(first.search([original], "voyage", 10)).toHaveLength(1);
    expect(first.cachedEntries).toBe(1);
    expect(second.cachedEntries).toBe(0);
    expect(
      first.search(
        [
          {
            ...projectEntry({ ...entry, title: "Comida" }, new Map()),
            fingerprint: original.fingerprint,
          },
        ],
        "voyage",
        10,
      ),
    ).toEqual([]);
    first.remove(entry.id);
    expect(first.cachedEntries).toBe(0);
    first.search([original], "voyage", 10);
    first.clear();
    expect(first.cachedEntries).toBe(0);
  });

  it("uses the existing worker revision and snapshot isolation protocol", () => {
    const a = createWorkerEngine();
    const b = createWorkerEngine();
    const snapshot = searchSnapshot([memory(0, "Viagem")], []);
    expect(a.search({ revision: 1, snapshot, query }).hits).toHaveLength(1);
    expect(
      b.search({ revision: 1, snapshot: searchSnapshot([], []), query }).hits,
    ).toEqual([]);
    expect(
      a.search({ revision: 2, snapshot: searchSnapshot([], []), query }).hits,
    ).toEqual([]);
    expect(() => a.search({ revision: 1, snapshot, query })).toThrow();
  });
});

const fixtures = [
  { title: "Viagem", query: "voyage", lang: "pt-fr" },
  { title: "Music", query: "música", lang: "en-pt" },
  { title: "Senderismo", query: "hiking", lang: "es-en" },
  { title: "Étude", query: "estudio", lang: "fr-es" },
  { title: "Trabalho à Paris", query: "travail", lang: "mixed" },
];

function quantile(samples: number[], fraction: number) {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1] ?? 0;
}

describe("LIFE synthetic concept benchmark (not semantic quality)", () => {
  for (const size of [1000, 5000]) {
    it("measures hybrid retrieval at " + size, () => {
      const entries = Array.from({ length: size }, (_, i) =>
        memory(i, fixtures[i]?.title ?? "Registro cotidiano " + i),
      );
      const index = new OfflineLifeSearch();
      const before = process.memoryUsage().heapUsed;
      const started = performance.now();
      index.reconcile(entries, []);
      const lexicalIndexMs = performance.now() - started;
      const coldStart = performance.now();
      index.search({ ...query, text: fixtures[0]!.query });
      const coldHybridMs = performance.now() - coldStart;
      const heapDeltaBytes = process.memoryUsage().heapUsed - before;
      const samples: number[] = [];
      const ranks = fixtures.map((fixture, i) => {
        let rank = 0;
        for (let repeat = 0; repeat < 20; repeat++) {
          const start = performance.now();
          const hits = index.search({ ...query, text: fixture.query });
          samples.push(performance.now() - start);
          rank = hits.findIndex((hit) => hit.entryId === entries[i]!.id) + 1;
        }
        return rank;
      });
      const recallAt10 = ranks.filter(Boolean).length / ranks.length;
      const mrr =
        ranks.reduce((sum, rank) => sum + (rank ? 1 / rank : 0), 0) /
        ranks.length;
      const ndcgAt10 =
        ranks.reduce(
          (sum, rank) => sum + (rank ? 1 / Math.log2(rank + 1) : 0),
          0,
        ) / ranks.length;
      expect(recallAt10).toBe(1);
      expect(index.search({ ...query, text: "unrelated" })).toEqual([]);
      const updateStart = performance.now();
      index.reconcile(entries.slice(1), []);
      expect(index.search(query)).toEqual([]);
      const updateMs = performance.now() - updateStart;
      console.info(
        "LIFE_INTEL_VECTOR_BENCH " +
          JSON.stringify({
            size,
            queries: samples.length,
            languages: fixtures.map((item) => item.lang),
            recallAt10,
            mrr,
            ndcgAt10,
            lexicalIndexMs,
            coldHybridMs,
            updateMs,
            heapDeltaBytes,
            p50Ms: quantile(samples, 0.5),
            p95Ms: quantile(samples, 0.95),
            p99Ms: quantile(samples, 0.99),
          }),
      );
      index.clear();
    });
  }
});
