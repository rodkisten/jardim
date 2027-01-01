import { evidenceSchema, type Evidence } from "./foundation";
import {
  assertVectorEpoch,
  prepareSemanticSnapshot,
  readExistingVectorFence,
  readVectors,
  vectorDimensions,
  type IndexedProjection,
} from "./real-vector-cache";
import type { SearchSnapshot } from "./search-snapshot";
import { normalizedDot, topK } from "./vector-engine";

const minimumSimilarity = 0.82;
const anchorLimit = 3;
const anchorPartLimit = 8;

type Part = { evidence: Evidence; values: number[] };
type Connection = {
  id: string;
  score: number;
  source: Evidence;
  evidence: Evidence;
};

export type SemanticDiscovery = {
  state: "missing" | "stale" | "no-anchor" | "ready";
  compared: number;
  eligible: number;
  hits: Connection[];
};

type VectorRow = NonNullable<Awaited<ReturnType<typeof readVectors>>>;

function contentParts(item: IndexedProjection, row: VectorRow, limit: number) {
  const parts: Part[] = [];
  for (const [index, partIndex] of row.parts.entries()) {
    const fragment = item.parts[partIndex]!;
    // A shared name or date is not independent semantic evidence.
    if (fragment.source === "context" || fragment.source === "date") continue;
    const start = index * vectorDimensions;
    parts.push({
      evidence: evidenceSchema.parse({
        ...fragment,
        entryId: item.id,
        fingerprint: item.fingerprint,
      }),
      values: Array.from(row.values.subarray(start, start + vectorDimensions)),
    });
    if (parts.length >= limit) break;
  }
  return parts;
}

function match(anchorParts: Part[], item: IndexedProjection, row: VectorRow) {
  let best: Connection | undefined;
  let compared = false;
  for (const [index, partIndex] of row.parts.entries()) {
    const fragment = item.parts[partIndex]!;
    if (fragment.source === "context" || fragment.source === "date") continue;
    compared = true;
    const start = index * vectorDimensions;
    const values = Array.from(
      row.values.subarray(start, start + vectorDimensions),
    );
    for (const source of anchorParts) {
      const score = normalizedDot(source.values, values);
      if (score < minimumSimilarity || (best && score <= best.score)) continue;
      best = {
        id: item.id,
        score,
        source: source.evidence,
        evidence: evidenceSchema.parse({
          ...fragment,
          entryId: item.id,
          fingerprint: item.fingerprint,
        }),
      };
    }
  }
  return { compared, hit: best };
}

async function readAnchors(items: IndexedProjection[], ids: Set<string>) {
  const parts: Part[] = [];
  for (const item of items) {
    if (!ids.has(item.id)) continue;
    const row = await readVectors(item);
    if (row) parts.push(...contentParts(item, row, anchorPartLimit));
  }
  return parts;
}

function empty(state: SemanticDiscovery["state"]): SemanticDiscovery {
  return { state, compared: 0, eligible: 0, hits: [] };
}

// Only read verified W8 passage vectors. No query embedding, model acquisition,
// mutation, identity inference, or automatic creation of a persisted connection.
export async function discoverConnections(
  snapshot: SearchSnapshot,
  anchorIds: readonly string[],
  excludedIds: readonly string[] = [],
): Promise<SemanticDiscovery> {
  const fence = await readExistingVectorFence();
  if (!fence?.digest) return empty("missing");
  const prepared = await prepareSemanticSnapshot(snapshot);
  if (prepared.digest !== fence.digest) return empty("stale");
  const ids = new Set(anchorIds.slice(0, anchorLimit));
  const excluded = new Set([...anchorIds, ...excludedIds]);
  const anchors = await readAnchors(prepared.items, ids);
  if (!anchors.length) return empty("no-anchor");
  const eligible = prepared.items.filter((item) => !excluded.has(item.id));
  let hits: Connection[] = [];
  let compared = 0;
  for (const item of eligible) {
    const row = await readVectors(item);
    if (!row) continue;
    const result = match(anchors, item, row);
    if (result.compared) compared++;
    if (result.hit) hits = topK([...hits, result.hit], 5);
  }
  await assertVectorEpoch(fence.epoch);
  return { state: "ready", compared, eligible: eligible.length, hits };
}
