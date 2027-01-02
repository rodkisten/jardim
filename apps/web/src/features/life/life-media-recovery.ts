import { lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { syncDB } from "../../utils/cloud-sync";
import {
  reconcilePageSet,
  syncStatus,
} from "../../utils/cloud-sync-orchestrator";
import { lifeDB } from "./store";
import { hydrateAsset } from "./life-hydration";
import { verifyLifeBlob } from "./life-integrity";
import { readLifePayload, sameLifePayload } from "./life-records";
import type { LifeAsset } from "./asset-domain";

async function validLocal(asset: LifeAsset) {
  try {
    await verifyLifeBlob(asset.blob, asset);
    if (asset.originalName) {
      if (!asset.original || !asset.originalSize || !asset.originalMime)
        return false;
      await verifyLifeBlob(asset.original, {
        size: asset.originalSize,
        mime: asset.originalMime,
        sha256: asset.originalSha256,
      });
    }
    return true;
  } catch {
    return false;
  }
}

/** Explicit authenticated read; repair only the local copy of an acknowledged revision. */
export async function verifyLifeMediaCopy(id: string) {
  if (!navigator.locks) throw new Error("Bloqueios indisponíveis.");
  return navigator.locks.request("jardim-life-sync", async () => {
    if (!(await syncStatus()).ready || !(await reconcilePageSet("life_assets")))
      throw new Error("Leitura remota incompleta.");
    return navigator.locks.request("jardim-cloud-sync", async () => {
      const db = lifeDB();
      const key: ["life_assets", string] = ["life_assets", id];
      const remote = await syncDB.remote.get(key);
      const baseline = await syncDB.baseline.get(key);
      const local = await db.assets.get(id);
      if (!remote || remote.deleted || !baseline ||
        baseline.revision !== remote.revision || !local ||
        !sameLifePayload(remote, await readLifePayload(...key)) ||
        await db.intents.get(key) || await db.resolutions.get(key) ||
        await syncDB.outbox.where("[collection+id]").equals(key).count())
        throw new Error("Mídia pendente ou divergente.");
      const payload = lifeAssetMetadata.parse(remote.payload);
      if (payload.id !== id || !payload.sha256)
        throw new Error("Integridade histórica indisponível.");
      // Verify R2 against the committed PostgreSQL metadata before touching local bytes.
      const restored = await hydrateAsset(payload);
      const valid = await validLocal(local);
      await db.transaction("rw", [db.entries, db.assets, db.intents, db.resolutions], async () => {
        if (await db.intents.get(key) || await db.resolutions.get(key) ||
          !(await db.entries.get(payload.entryId)) ||
          !sameLifePayload(remote, await readLifePayload(...key)))
          throw new Error("Estado local alterado.");
        if (!valid) await db.assets.put(restored);
      });
      return valid ? "confirmed" as const : "restored" as const;
    });
  });
}
