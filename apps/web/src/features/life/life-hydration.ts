import {
  contextSchema,
  entrySchema,
  lifeAssetMetadata,
} from "@rodkisten/jardim-contracts/life";
import { syncDB, type Remote } from "../../utils/cloud-sync";
import { detachedBlob } from "@rodkisten/jardim-local-db";
import { lifeDB, lifeVersion } from "./store";
import { downloadLifeBlob } from "./life-upload";
import { verifyLifeBlob } from "./life-integrity";
import {
  type LifeCollection,
  type LifePayload,
  lifeCollections,
  readLifePayload,
  readLifeSnapshot,
  sameLifePayload,
  withLifeRecords,
} from "./life-records";

async function canHydrate(row: Remote, collection: LifeCollection) {
  const key: [LifeCollection, string] = [collection, row.id];
  if (await lifeDB().intents.get(key)) return false;
  const local = await readLifePayload(collection, row.id);
  if (!local || sameLifePayload(row, local)) return true;
  const baseline = await syncDB.baseline.get(key);
  return Boolean(baseline && sameLifePayload(baseline, local));
}

export async function hydrateAsset(payload: LifePayload, allowed: () => boolean = () => true) {
  if (!allowed()) throw new Error("Sincronização interrompida.");
  const asset = lifeAssetMetadata.parse(payload);
  const blob = await downloadLifeBlob(asset.id);
  await verifyLifeBlob(blob, asset);
  let original: Blob | undefined;
  if (asset.originalName) {
    if (!asset.originalSize || !asset.originalMime)
      throw new Error("Metadados do original incompletos.");
    if (!allowed()) throw new Error("Sincronização interrompida.");
    original = await downloadLifeBlob(asset.id, true);
    await verifyLifeBlob(original, {
      size: asset.originalSize,
      mime: asset.originalMime,
      sha256: asset.originalSha256,
    });
    original = await detachedBlob(original);
  }
  return { ...asset, blob: await detachedBlob(blob), original };
}

export async function applyRow(
  row: Remote,
  collection: LifeCollection,
  payload: LifePayload | null,
  asset: Awaited<ReturnType<typeof hydrateAsset>> | undefined,
) {
  const db = lifeDB();
  if (payload === null) {
    if (collection === "life_entries") {
      if (await db.assets.where("entryId").equals(row.id).count()) return false;
      await db.entries.delete(row.id);
    } else if (collection === "life_contexts") {
      if (await db.contexts.where("personId").equals(row.id).count())
        return false;
      await db.contexts.delete(row.id);
    } else await db.assets.delete(row.id);
    return true;
  }
  if (collection === "life_entries") {
    await db.entries.put(entrySchema.parse(payload));
  } else if (collection === "life_contexts") {
    const context = contextSchema.parse(payload);
    if (
      context.kind === "relationship" &&
      (await db.contexts.get(context.personId))?.kind !== "person"
    )
      return false;
    await db.contexts.put(context);
  } else {
    if (!asset || !(await db.entries.get(asset.entryId))) return false;
    await db.assets.put(asset);
  }
  return true;
}

export function parseRemotePayload(row: Remote, collection: LifeCollection) {
  if (row.deleted) return null;
  switch (collection) {
    case "life_entries":
      return entrySchema.parse(row.payload);
    case "life_contexts":
      return contextSchema.parse(row.payload);
    case "life_assets":
      return lifeAssetMetadata.parse(row.payload);
  }
}

async function hydrateRow(row: Remote, collection: LifeCollection, allowed: () => boolean) {
  if (!allowed()) return false;
  const db = lifeDB();
  const key: [LifeCollection, string] = [collection, row.id];
  if (await syncDB.outbox.where("[collection+id]").equals(key).count()) return;
  // Read cloud baseline outside the GardenDB transaction (separate IndexedDB).
  const baseline = await syncDB.baseline.get(key);
  if (!(await canHydrate(row, collection))) return;
  const local = await readLifePayload(collection, row.id);
  const payload = parseRemotePayload(row, collection);
  if (payload && payload.id !== row.id) throw new Error("Identidade inválida.");
  const equal = sameLifePayload(row, local);
  const asset =
    collection === "life_assets" && payload && !equal
      ? await hydrateAsset(payload, allowed)
      : undefined;
  if (!allowed()) return false;
  const applied = await withLifeRecords(async () => {
    if (await db.intents.get(key)) return false;
    const latest = await readLifePayload(collection, row.id);
    // Recheck after downloading: local edits always win over background hydration.
    if (sameLifePayload(row, latest)) return true;
    if (latest && !(baseline && sameLifePayload(baseline, latest)))
      return false;
    const previous = await readLifeSnapshot(collection, row.id);
    const applied = await applyRow(row, collection, payload, asset);
    if (applied && previous)
      await db.versions.add(lifeVersion(collection, row.id, "hydration", previous));
    return applied;
  });
  if (applied) await syncDB.baseline.put(row);
  return applied;
}

export async function hydrateLife(allowed: () => boolean = () => true) {
  let incomplete = 0;
  for (const collection of lifeCollections) {
    const rows = await syncDB.remote
      .where("collection")
      .equals(collection)
      .toArray();
    for (const row of rows) {
      if (!allowed()) return incomplete + 1;
      try {
        if (!row.deleted && (await hydrateRow(row, collection, allowed)) === false)
          incomplete++;
      } catch {
        incomplete++;
      }
    }
  }
  // Delete children first; tombstones never cascade over unsynced local data.
  for (const collection of [...lifeCollections].reverse()) {
    const rows = await syncDB.remote
      .where("collection")
      .equals(collection)
      .toArray();
    for (const row of rows) {
      if (!allowed()) return incomplete + 1;
      try {
        if (row.deleted && (await hydrateRow(row, collection, allowed)) === false)
          incomplete++;
      } catch {
        incomplete++;
      }
    }
  }
  return incomplete;
}
