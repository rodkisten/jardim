import Dexie, { type EntityTable } from "dexie";
import { modelRevision, clearModelCache } from "./real-model-download";
import { projectEntry, type Projection } from "./projection";
import type { SearchSnapshot } from "./search-snapshot";

export const vectorDimensions = 384;
const version = modelRevision + ":e5-int8:parts-v1:256:mean-l2";
const databaseName = "jardim-life-semantic-v1";

type VectorRecord = {
  id: string;
  digest: string;
  values: Float32Array;
  parts: number[];
};
type Fence = { key: "snapshot"; digest: string; epoch: number };
export type IndexedProjection = Projection & {
  digest: string;
  partIndexes: number[];
};
export type PreparedSnapshot = { items: IndexedProjection[]; digest: string };

class SemanticDB extends Dexie {
  vectors!: EntityTable<VectorRecord, "id">;
  meta!: EntityTable<Fence, "key">;

  constructor() {
    super(databaseName);
    this.version(1).stores({ vectors: "id", meta: "key" });
  }
}

let database: SemanticDB | undefined;
function semanticDB() {
  return (database ??= new SemanticDB());
}

async function digest(text: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function prepareSemanticSnapshot(
  snapshot: SearchSnapshot,
  signal?: AbortSignal,
): Promise<PreparedSnapshot> {
  const contexts = new Map(snapshot.contexts.map((item) => [item.id, item]));
  const items: IndexedProjection[] = [];
  for (const entry of snapshot.entries) {
    signal?.throwIfAborted();
    const item = projectEntry(entry, contexts);
    const text = item.parts.flatMap((part, index) =>
      part.source !== "date" ? [index] : [],
    );
    const partIndexes = text.length
      ? text
      : item.parts.map((_, index) => index);
    if (partIndexes.length)
      items.push({
        ...item,
        partIndexes,
        digest: await digest(version + ":" + item.signature),
      });
  }
  const signature = items
    .map((item) => item.id + ":" + item.digest)
    .sort()
    .join("\n");
  signal?.throwIfAborted();
  return { items, digest: await digest(version + ":" + signature) };
}

// Every write is fenced by the authoritative active snapshot. No original text
// or content signature is persisted, only digests, IDs and Float32 vectors.
export async function reconcileVectors(
  snapshot: PreparedSnapshot,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  const db = semanticDB();
  const active = new Map(snapshot.items.map((item) => [item.id, item.digest]));
  return db.transaction("rw", db.vectors, db.meta, async () => {
    signal?.throwIfAborted();
    const prior = await db.meta.get("snapshot");
    if (prior?.digest === snapshot.digest) return prior.epoch;
    const obsolete: string[] = [];
    await db.vectors.each((row) => {
      if (active.get(row.id) !== row.digest) obsolete.push(row.id);
    });
    signal?.throwIfAborted();
    await db.vectors.bulkDelete(obsolete);
    const epoch = (prior?.epoch ?? 0) + 1;
    await db.meta.put({ key: "snapshot", digest: snapshot.digest, epoch });
    return epoch;
  });
}

export async function maintainExistingVectors(
  snapshot: SearchSnapshot,
  signal: AbortSignal,
) {
  // Merely visiting LIFE does not create an index or run inference.
  if (!(await Dexie.exists(databaseName))) return;
  const prepared = await prepareSemanticSnapshot(snapshot, signal);
  await reconcileVectors(prepared, signal);
}

export async function readVectors(item: IndexedProjection) {
  const row = await semanticDB().vectors.get(item.id);
  if (
    !row ||
    row.digest !== item.digest ||
    !(row.values instanceof Float32Array) ||
    row.values.length !== item.partIndexes.length * vectorDimensions ||
    row.parts.length !== item.partIndexes.length ||
    !row.parts.every((part, index) => part === item.partIndexes[index]) ||
    !row.values.every(Number.isFinite)
  )
    return undefined;
  return row;
}

export async function writeVectors(
  item: IndexedProjection,
  values: Float32Array,
  epoch: number,
) {
  const db = semanticDB();
  await db.transaction("rw", db.vectors, db.meta, async () => {
    if ((await db.meta.get("snapshot"))?.epoch !== epoch)
      throw new Error("Semantic snapshot changed");
    await db.vectors.put({
      id: item.id,
      digest: item.digest,
      parts: item.partIndexes,
      values,
    });
  });
}

export async function clearSemanticCache() {
  const db = semanticDB();
  await db.transaction("rw", db.vectors, db.meta, async () => {
    const prior = await db.meta.get("snapshot");
    await db.vectors.clear();
    await db.meta.put({
      key: "snapshot",
      digest: "",
      epoch: (prior?.epoch ?? 0) + 1,
    });
  });
  await clearModelCache();
}

export async function vectorCacheCount() {
  return semanticDB().vectors.count();
}

export async function assertVectorEpoch(epoch: number) {
  if ((await semanticDB().meta.get("snapshot"))?.epoch !== epoch)
    throw new Error("Semantic snapshot changed");
}

export async function readExistingVectorFence() {
  if (!(await Dexie.exists(databaseName))) return undefined;
  return semanticDB().meta.get("snapshot");
}
