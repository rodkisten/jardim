import { OfflineLifeSearch } from "./offline-search";
import { SyntheticVectorProvider, validateVector } from "./model-registry";
import { normalizeL2, normalizedDot, topK } from "./vector-engine";
import {
  expandedDocuments,
  expandedQueries,
} from "./expanded-evaluation-dataset";
import type { SearchEntry } from "./search-snapshot";

const entries: SearchEntry[] = expandedDocuments.map((doc, index) => ({
  id: "00000000-0000-4000-8000-" + String(index + 1).padStart(12, "0"),
  kind: "event",
  title: doc.text,
  original: "",
  narrative: "",
  temporal: { precision: "unknown", value: "", end: "", approximate: false },
}));
const ids = new Map(
  expandedDocuments.map((doc, index) => [doc.key, entries[index]!.id]),
);

function measure(search: (text: string) => string[]) {
  const ranks: number[] = [];
  const negatives: boolean[] = [];
  const timings: number[] = [];
  for (const query of expandedQueries) {
    const start = performance.now();
    const hits = search(query.text).slice(0, 3);
    timings.push(performance.now() - start);
    if (query.expected === null) negatives.push(hits.length > 0);
    else ranks.push(hits.indexOf(ids.get(query.expected)!) + 1);
  }
  const sum = (values: number[]) =>
    values.reduce((total, value) => total + value, 0);
  timings.sort((a, b) => a - b);
  return {
    positives: ranks.length,
    negatives: negatives.length,
    recallAt3: ranks.filter(Boolean).length / ranks.length,
    mrr: sum(ranks.map((rank) => (rank ? 1 / rank : 0))) / ranks.length,
    ndcgAt3:
      sum(ranks.map((rank) => (rank ? 1 / Math.log2(rank + 1) : 0))) /
      ranks.length,
    negativeFalsePositiveRate:
      negatives.filter(Boolean).length / negatives.length,
    p95Ms: timings[Math.ceil(timings.length * 0.95) - 1] ?? 0,
  };
}

export function evaluateExpandedBaseline() {
  const lexical = new OfflineLifeSearch();
  const hybrid = new OfflineLifeSearch();
  lexical.reconcile(entries, []);
  hybrid.reconcile(entries, []);
  const provider = new SyntheticVectorProvider();
  const vector = (text: string) =>
    normalizeL2(validateVector(provider.model, provider.embed(text)));
  const docs = entries.map((entry) => ({
    id: entry.id,
    values: vector(entry.title),
  }));
  try {
    return {
      kind: "expanded-evaluation" as const,
      purpose: "synthetic-baseline-only" as const,
      documents: entries.length,
      queries: expandedQueries.length,
      lexical: measure((text) =>
        lexical.search({ text, limit: 3 }).map((hit) => hit.entryId),
      ),
      syntheticVector: measure((text) => {
        const query = vector(text);
        return topK(
          docs
            .map((doc) => ({
              id: doc.id,
              score: normalizedDot(doc.values, query),
            }))
            .filter((hit) => hit.score > 0),
          3,
        ).map((hit) => hit.id);
      }),
      syntheticHybrid: measure((text) =>
        hybrid
          .search({ text, limit: 3, mode: "synthetic-hybrid" })
          .map((hit) => hit.entryId),
      ),
      activation: "blocked" as const,
      fallback: "lexical" as const,
    };
  } finally {
    lexical.clear();
    hybrid.clear();
  }
}
