import { lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { syncDB } from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";
import { reconcilePageSet, syncStatus } from "../../utils/cloud-sync-orchestrator";
import { downloadLegacy, legacyMetadata } from "./life-legacy-media";
import { lifeDB, lifeVersion } from "./store";
import { recoverLifeResolutions } from "./life-conflicts";

export async function listLegacyLifeAssets() {
  const rows = await syncDB.remote.where("collection").equals("life_assets").toArray();
  const result = [];
  for (const row of rows) {
    if (row.deleted) continue;
    const parsed = lifeAssetMetadata.safeParse(row.payload);
    if (!parsed.success || parsed.data.id !== row.id || !legacyMetadata(parsed.data)) continue;
    if (await lifeDB().assets.get(row.id)) continue;
    result.push({ row, asset: parsed.data });
  }
  return result;
}

export type LegacyLifeAsset = Awaited<ReturnType<typeof listLegacyLifeAssets>>[number];

/** Explicit local recovery: calculated hashes are not historical server receipts. */
export async function recoverLegacyLifeAsset(candidate: LegacyLifeAsset) {
  if (!navigator.locks) throw new Error("Sincronização indisponível.");
  return navigator.locks.request("jardim-life-sync", async () => {
    if (!(await syncStatus()).ready || !(await reconcilePageSet("life_assets")))
      throw new Error("Leitura remota incompleta.");
    return navigator.locks.request("jardim-cloud-sync", async () => {
      await recoverLifeResolutions();
      const db = lifeDB();
      const key: ["life_assets", string] = ["life_assets", candidate.row.id];
      const remote = await syncDB.remote.get(key);
      if (!remote || canonical(remote) !== canonical(candidate.row) ||
          await syncDB.outbox.where("[collection+id]").equals(key).count())
        throw new Error("Mídia alterada ou pendente.");
      const { asset, hashes } = await downloadLegacy(candidate.asset);
      await db.transaction("rw", [db.entries, db.assets, db.intents, db.versions], async () => {
        if (await db.assets.get(asset.id) || await db.intents.get(key) ||
            !(await db.entries.get(asset.entryId)))
          throw new Error("Estado local alterado.");
        await db.assets.add(asset);
        await db.versions.add(lifeVersion("life_assets", asset.id, "legacy-recovery", candidate.asset,
          { revision: remote.revision, remoteOnly: true, recoveryHashes: hashes }));
      });
      // Payload is unchanged, so later hydration can reconstruct this baseline after interruption.
      await syncDB.baseline.put(remote);
    });
  });
}
