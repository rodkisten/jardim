import { expose } from "comlink";
import type { SearchSnapshot } from "./search-snapshot";
import { projectEntry } from "./projection";
import { normalizedDot, topK } from "./vector-engine";
import { evidenceSchema } from "./foundation";
import { loadRealModel } from "./real-model-runtime";
import { OfflineLifeSearch, reciprocalRankFusion } from "./offline-search";

type Model = Awaited<ReturnType<typeof loadRealModel>>;
const abort = new AbortController();
let model: Model | undefined;
let busy = false;
const lexical = new OfflineLifeSearch();
const cache = new Map<string, { signature: string; values: number[] }>();

async function load() {
  if (busy) throw new Error("Model busy");
  if (model) return;
  busy = true;
  try {
    model = await loadRealModel(abort.signal);
  } finally {
    busy = false;
  }
}

async function search(snapshot: SearchSnapshot, query: string) {
  if (!model || busy) throw new Error("Model unavailable");
  busy = true;
  try {
    return await rank(model, snapshot, query);
  } finally {
    busy = false;
  }
}

async function rank(runtime: Model, snapshot: SearchSnapshot, query: string) {
  const text = query.trim().slice(0, 300);
  if (!text) throw new Error("Empty query");
  const contexts = new Map(snapshot.contexts.map((item) => [item.id, item]));
  const entries = snapshot.entries.slice(0, 128);
  const active = new Set(entries.map((item) => item.id));
  for (const id of cache.keys()) if (!active.has(id)) cache.delete(id);
  lexical.reconcile(snapshot.entries, snapshot.contexts);
  const lexicalHits = lexical.search({ text, limit: 20 });
  const queryVector = await runtime.embed({ purpose: "query", text });
  const candidates = [];
  // Start with up to 128 active memories; the UI discloses coverage.
  for (const entry of entries) {
    const item = projectEntry(entry, contexts);
    const part =
      item.parts.find((fragment) => fragment.source === "title") ??
      item.parts[0];
    if (!part) continue;
    const combined =
      item.parts
        .filter((fragment) => fragment.source !== "date")
        .map((fragment) => fragment.text)
        .join(" ")
        .slice(0, 800)
        .trim() || part.text;
    const prior = cache.get(item.id);
    const values =
      prior?.signature === item.signature
        ? prior.values
        : await runtime.embed({ purpose: "passage", text: combined });
    cache.set(item.id, { signature: item.signature, values });
    const score = normalizedDot(queryVector, values);
    candidates.push({
      id: item.id,
      score,
      evidence: evidenceSchema.parse({
        ...part,
        entryId: item.id,
        fingerprint: item.fingerprint,
      }),
    });
  }
  const vector = topK(
    candidates.filter((candidate) => candidate.score >= 0.75),
    20,
  );
  const scores = new Map(vector.map((hit) => [hit.id, hit]));
  const fused = reciprocalRankFusion([
    { ids: lexicalHits.map((hit) => hit.entryId), weight: 1 },
    { ids: vector.map((hit) => hit.id), weight: 1 },
  ]);
  return {
    indexed: candidates.length,
    total: snapshot.entries.length,
    hits: fused
      .slice(0, 10)
      .map(([id]) => ({
        id,
        similarity: scores.get(id)?.score,
        evidence:
          lexicalHits.find((hit) => hit.entryId === id)?.evidence[0] ??
          scores.get(id)?.evidence,
      })),
  };
}

export const realSearchWorker = { load, search };
export type RealSearchWorker = typeof realSearchWorker;
expose(realSearchWorker);
