import type { AsyncVectorProvider } from "./runtime-contract";
import { validateVector } from "./model-registry";
import { normalizeL2, normalizedDot, topK } from "./vector-engine";
import { evaluationDocuments, evaluationQueries } from "./evaluation-dataset";

export const evaluationCriteria = Object.freeze({
  minRecallAt3: 0.95,
  minMrr: 0.9,
  minNdcgAt3: 0.9,
  maxNegativeFalsePositiveRate: 0,
  maxP95Ms: 1000,
});

async function embed(
  provider: AsyncVectorProvider,
  text: string,
  signal: AbortSignal,
) {
  return normalizeL2(
    validateVector(provider.model, await provider.embed(text, signal)),
  );
}

function summarize(ranks: number[], negatives: boolean[], timings: number[]) {
  const sum = (values: number[]) =>
    values.reduce((total, value) => total + value, 0);
  const sorted = [...timings].sort((a, b) => a - b);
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
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1] ?? 0,
  };
}

type Metrics = ReturnType<typeof summarize>;

export function evaluateCriteria(metrics: Metrics) {
  return (
    metrics.recallAt3 >= evaluationCriteria.minRecallAt3 &&
    metrics.mrr >= evaluationCriteria.minMrr &&
    metrics.ndcgAt3 >= evaluationCriteria.minNdcgAt3 &&
    metrics.negativeFalsePositiveRate <=
      evaluationCriteria.maxNegativeFalsePositiveRate &&
    metrics.p95Ms <= evaluationCriteria.maxP95Ms
  );
}

export async function evaluateSyntheticModel(
  provider: AsyncVectorProvider,
  signal: AbortSignal,
) {
  try {
    await provider.load(signal);
    const docs = [];
    for (const document of evaluationDocuments) {
      docs.push({
        id: document.id,
        vector: await embed(provider, document.text, signal),
      });
    }
    const ranks: number[] = [];
    const negatives: boolean[] = [];
    const timings: number[] = [];
    for (const query of evaluationQueries) {
      signal.throwIfAborted();
      const start = performance.now();
      const vector = await embed(provider, query.text, signal);
      const hits = topK(
        docs
          .map((doc) => ({
            id: doc.id,
            score: normalizedDot(doc.vector, vector),
          }))
          .filter((hit) => hit.score > 0),
        3,
      );
      timings.push(performance.now() - start);
      if (query.expected === null) negatives.push(hits.length > 0);
      else ranks.push(hits.findIndex((hit) => hit.id === query.expected) + 1);
    }
    const metrics = summarize(ranks, negatives, timings);
    return {
      purpose: "synthetic-evaluation-only" as const,
      modelId: provider.model.id,
      version: provider.model.version,
      metrics,
      pass: evaluateCriteria(metrics),
      activation: "blocked" as const,
      fallback: "lexical" as const,
    };
  } finally {
    provider.dispose();
  }
}
