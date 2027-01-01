import { expose } from "comlink";
import { discoverConnections } from "./semantic-discovery";
import { organizeMemory } from "./organization-suggestions";
import type { SearchSnapshot } from "./search-snapshot";
import { normalizedDot, topK } from "./vector-engine";
import { evidenceSchema } from "./foundation";
import { loadRealModel } from "./real-model-runtime";
import { modelBytes } from "./real-model-download";
import { OfflineLifeSearch, reciprocalRankFusion } from "./offline-search";
import {
  assertVectorEpoch,
  prepareSemanticSnapshot,
  readVectors,
  reconcileVectors,
  vectorDimensions,
  writeVectors,
  vectorCacheCount,
  type IndexedProjection,
} from "./real-vector-cache";

type Model = Awaited<ReturnType<typeof loadRealModel>>;
const abort = new AbortController();
let model: Model | undefined;
let busy = false;
const lexical = new OfflineLifeSearch();
let indexed:
  | { items: IndexedProjection[]; epoch: number; total: number }
  | undefined;
const progress = {
  phase: "idle" as "idle" | "loading" | "indexing" | "ready" | "searching",
  indexed: false,
  modelBytes,
  loadedBytes: 0,
  cachedBytes: 0,
  total: 0,
  processed: 0,
  generated: 0,
  reused: 0,
  chunks: 0,
};
const artifactProgress = new Map<
  string,
  { loaded: number; source: "cache" | "network" }
>();

function status() {
  return { ...progress };
}

async function load() {
  if (busy) throw new Error("Model busy");
  if (model) return status();
  busy = true;
  progress.phase = "loading";
  try {
    model = await loadRealModel(abort.signal, (name, loaded, source) => {
      artifactProgress.set(name, { loaded, source });
      const parts = [...artifactProgress.values()];
      progress.loadedBytes = parts.reduce((sum, part) => sum + part.loaded, 0);
      progress.cachedBytes = parts
        .filter((part) => part.source === "cache")
        .reduce((sum, part) => sum + part.loaded, 0);
    });
    progress.phase = "ready";
    return status();
  } finally {
    busy = false;
  }
}

async function embedEntry(runtime: Model, item: IndexedProjection) {
  const values = new Float32Array(item.partIndexes.length * vectorDimensions);
  for (const [index, partIndex] of item.partIndexes.entries()) {
    const part = item.parts[partIndex]!;
    const vector = await runtime.embed({ purpose: "passage", text: part.text });
    values.set(vector, index * vectorDimensions);
    progress.chunks++;
  }
  return values;
}

async function index(snapshot: SearchSnapshot) {
  if (!model || busy) throw new Error("Model unavailable");
  busy = true;
  indexed = undefined;
  Object.assign(progress, {
    phase: "indexing",
    indexed: false,
    total: snapshot.entries.length,
    processed: 0,
    generated: 0,
    reused: 0,
    chunks: 0,
  });
  try {
    const prepared = await prepareSemanticSnapshot(snapshot, abort.signal);
    progress.total = prepared.items.length;
    const epoch = await reconcileVectors(prepared, abort.signal);
    // Commit one completed memory at a time. Terminating the Worker keeps
    // already committed entries, so the next session can resume.
    for (const item of prepared.items) {
      const existing = await readVectors(item);
      if (existing) progress.reused++;
      else {
        const values = await embedEntry(model, item);
        await writeVectors(item, values, epoch);
        progress.generated++;
      }
      progress.processed++;
    }
    await assertVectorEpoch(epoch);
    lexical.reconcile(snapshot.entries, snapshot.contexts);
    indexed = { items: prepared.items, epoch, total: snapshot.entries.length };
    progress.phase = "ready";
    progress.indexed = true;
    return { ...status(), stored: await vectorCacheCount() };
  } finally {
    busy = false;
  }
}

type Candidate = {
  id: string;
  score: number;
  evidence: ReturnType<typeof evidenceSchema.parse>;
};
async function bestCandidate(
  item: IndexedProjection,
  query: number[],
): Promise<Candidate | undefined> {
  const row = await readVectors(item);
  if (!row) return undefined;
  let score = -1;
  let best = 0;
  for (const [index, partIndex] of row.parts.entries()) {
    const start = index * vectorDimensions;
    const similarity = normalizedDot(
      Array.from(row.values.subarray(start, start + vectorDimensions)),
      query,
    );
    if (similarity > score) {
      score = similarity;
      best = partIndex;
    }
  }
  if (score < 0.75) return undefined;
  return {
    id: item.id,
    score,
    evidence: evidenceSchema.parse({
      ...item.parts[best],
      entryId: item.id,
      fingerprint: item.fingerprint,
    }),
  };
}

async function search(query: string) {
  const current = indexed;
  if (!model || !current || busy) throw new Error("Index unavailable");
  const text = query.trim().slice(0, 300);
  if (!text) throw new Error("Empty query");
  busy = true;
  progress.phase = "searching";
  try {
    const queryVector = await model.embed({ purpose: "query", text });
    const candidates: Candidate[] = [];
    await assertVectorEpoch(current.epoch);
    for (const item of current.items) {
      const hit = await bestCandidate(item, queryVector);
      if (hit) candidates.push(hit);
    }
    await assertVectorEpoch(current.epoch);
    return fuse(text, candidates, current.items.length, current.total);
  } finally {
    busy = false;
    progress.phase = "ready";
  }
}

function fuse(
  text: string,
  candidates: Candidate[],
  count: number,
  total: number,
) {
  const lexicalHits = lexical.search({ text, limit: 20 });
  const vector = topK(candidates, 20);
  const scores = new Map(vector.map((hit) => [hit.id, hit]));
  const fused = reciprocalRankFusion([
    { ids: lexicalHits.map((hit) => hit.entryId), weight: 1 },
    { ids: vector.map((hit) => hit.id), weight: 1 },
  ]);
  return {
    indexed: count,
    total,
    hits: fused.slice(0, 10).map(([id]) => ({
      id,
      similarity: scores.get(id)?.score,
      evidence:
        lexicalHits.find((hit) => hit.entryId === id)?.evidence[0] ??
        scores.get(id)?.evidence,
    })),
  };
}

export const realSearchWorker = {
  load,
  index,
  search,
  status,
  discover: discoverConnections,
  organize: organizeMemory,
};
export type RealSearchWorker = typeof realSearchWorker;
expose(realSearchWorker);
