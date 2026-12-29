import {
  entrySchema,
  contextSchema,
  lifeAssetMetadata,
} from "@rodkisten/jardim-contracts/life";
import { canonical } from "../../utils/cloud-sync-equality";
import { lifeDB, type LifeIntent } from "./store";

export type LifeCollection = LifeIntent["collection"];
export const lifeCollections = [
  "life_entries",
  "life_contexts",
  "life_assets",
] as const;

export type LifePayload = Record<string, unknown> & { id: string };

export function intentKey(intent: Pick<LifeIntent, "collection" | "id">) {
  return [intent.collection, intent.id] as [LifeCollection, string];
}

export function sameLifePayload(
  row: { deleted: boolean; payload: unknown },
  payload: LifePayload | null,
) {
  return (
    row.deleted === (payload === null) &&
    canonical(row.payload) === canonical(payload)
  );
}

export async function readLifePayload(
  collection: LifeCollection,
  id: string,
): Promise<LifePayload | null> {
  const db = lifeDB();
  switch (collection) {
    case "life_entries": {
      const entry = await db.entries.get(id);
      return entry ? entrySchema.parse(entry) : null;
    }
    case "life_contexts": {
      const context = await db.contexts.get(id);
      return context ? contextSchema.parse(context) : null;
    }
    case "life_assets": {
      const asset = await db.assets.get(id);
      return asset ? lifeAssetMetadata.parse(asset) : null;
    }
  }
}

export async function readLifeSnapshot(collection: LifeCollection, id: string) {
  const db = lifeDB();
  if (collection === "life_entries") return (await db.entries.get(id)) ?? null;
  if (collection === "life_contexts") return (await db.contexts.get(id)) ?? null;
  return (await db.assets.get(id)) ?? null;
}

export function withLifeRecords<T>(run: () => Promise<T>) {
  const db = lifeDB();
  return db.transaction(
    "rw",
    [db.entries, db.contexts, db.assets, db.intents, db.versions, db.resolutions],
    run,
  );
}

export async function retireIntent(intent: LifeIntent) {
  const db = lifeDB();
  return db.transaction("rw", db.intents, async () => {
    const key = intentKey(intent);
    if ((await db.intents.get(key))?.token !== intent.token) return false;
    await db.intents.delete(key);
    return true;
  });
}
