import {
  contextSchema,
  entrySchema,
  lifeAssetMetadata,
} from "@rodkisten/jardim-contracts/life";
import { syncDB } from "../../utils/cloud-sync";
import { lifeDB } from "./store";
import { detachedBlob } from "@rodkisten/jardim-local-db";

async function download(id: string, original = false) {
  const response = await fetch(
    "/v2/life/media/" + id + (original ? "/original" : ""),
    { credentials: "same-origin", cache: "no-store",
      signal: AbortSignal.timeout(120000) },
  );
  if (!response.ok) throw new Error("Arquivo remoto indisponível.");
  return detachedBlob(await response.blob());
}

export async function hydrateLife() {
  const db = lifeDB();
  for (const row of await syncDB.remote.where("collection").equals("life_entries").toArray()) {
    if (row.deleted || await db.entries.get(row.id)) continue;
    const entry = entrySchema.parse(row.payload);
    if (entry.id !== row.id) throw new Error("Identidade inválida.");
    await db.transaction("rw", db.entries, async () => {
      if (!(await db.entries.get(row.id))) await db.entries.add(entry);
    });
  }
  for (const row of await syncDB.remote.where("collection").equals("life_contexts").toArray()) {
    if (row.deleted || await db.contexts.get(row.id)) continue;
    const context = contextSchema.parse(row.payload);
    if (context.id !== row.id) throw new Error("Identidade inválida.");
    await db.transaction("rw", db.contexts, async () => {
      if (!(await db.contexts.get(row.id))) await db.contexts.add(context);
    });
  }
  for (const row of await syncDB.remote.where("collection").equals("life_assets").toArray()) {
    if (row.deleted || await db.assets.get(row.id)) continue;
    if (await db.intents.get(["life_assets", row.id])) continue;
    const asset = lifeAssetMetadata.parse(row.payload);
    if (asset.id !== row.id) throw new Error("Identidade inválida.");
    const blob = await download(asset.id);
    if (blob.size !== asset.size || blob.type !== asset.mime)
      throw new Error("Arquivo remoto inválido.");
    const original = asset.originalName ? await download(asset.id, true) : undefined;
    await db.transaction("rw", db.entries, db.assets, db.intents, async () => {
      if (await db.intents.get(["life_assets", row.id])) return;
      if (!(await db.entries.get(asset.entryId))) return;
      if (!(await db.assets.get(row.id)))
        await db.assets.add({ ...asset, blob, original });
    });
  }
}
