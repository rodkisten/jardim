import { describe, expect, it } from "vitest";
import type { LifeEntry } from "@rodkisten/jardim-contracts/life";
import { OfflineLifeSearch } from "../apps/web/src/features/life/intelligence/offline-search";

const examples = [
  { title: "Férias em São Paulo", query: "ferias sao paulo", lang: "pt" },
  {
    title: "Mountain trail in Scotland",
    query: "mountain scotland",
    lang: "en",
  },
  { title: "Viaje a Córdoba", query: "viaje cordoba", lang: "es" },
  { title: "Café à Paris", query: "cafe paris", lang: "fr" },
  { title: "Viagem hiking na serra", query: "viagem hiking", lang: "mixed" },
];
function memory(index: number, title: string): LifeEntry {
  return {
    id: "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
    kind: "event",
    title,
    original: "Arquivo sintético de teste " + index,
    narrative: "",
    temporal: { precision: "unknown", value: "", end: "", approximate: false },
    createdAt: 0,
    updatedAt: 0,
  };
}

function quantile(samples: number[], fraction: number) {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1] ?? 0;
}

describe("LIFE synthetic retrieval benchmark", () => {
  for (const size of [1000, 5000]) {
    it("measures corpus of " + size, () => {
      const entries = Array.from({ length: size }, (_, index) =>
        memory(index, examples[index]?.title ?? "Registro cotidiano " + index),
      );
      const engine = new OfflineLifeSearch();
      const heapBefore = process.memoryUsage().heapUsed;
      const start = performance.now();
      engine.reconcile(entries, []);
      const indexMs = performance.now() - start;
      const heapDeltaBytes = process.memoryUsage().heapUsed - heapBefore;
      const samples: number[] = [];
      const ranks = examples.map((example, index) => {
        const expected = entries[index]!.id;
        let rank = 0;
        for (let repeat = 0; repeat < 20; repeat++) {
          const queryStart = performance.now();
          const hits = engine.search({ text: example.query, limit: 10 });
          samples.push(performance.now() - queryStart);
          rank = hits.findIndex((hit) => hit.entryId === expected) + 1;
        }
        return rank;
      });
      const recall = ranks.filter(Boolean).length / ranks.length;
      const mrr =
        ranks.reduce((sum, rank) => sum + (rank ? 1 / rank : 0), 0) /
        ranks.length;
      const ndcg =
        ranks.reduce(
          (sum, rank) => sum + (rank ? 1 / Math.log2(rank + 1) : 0),
          0,
        ) / ranks.length;
      const updateStart = performance.now();
      engine.reconcile(entries.slice(1), []);
      const updateMs = performance.now() - updateStart;
      expect(engine.search({ text: examples[0]!.query })).toEqual([]);
      console.info(
        "LIFE_INTEL_BENCH " +
          JSON.stringify({
            size,
            queries: samples.length,
            languages: examples.map((item) => item.lang),
            recallAt10: recall,
            mrr,
            ndcgAt10: ndcg,
            indexMs,
            updateMs,
            heapDeltaBytes,
            p50Ms: quantile(samples, 0.5),
            p95Ms: quantile(samples, 0.95),
            p99Ms: quantile(samples, 0.99),
          }),
      );
      expect(recall).toBe(1);
      engine.clear();
    });
  }
});
