import { lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { downloadLegacy, legacyMetadata } from "./life-legacy-media";
import { syncDB } from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";
import { reconcilePageSet, syncStatus } from "../../utils/cloud-sync-orchestrator";
import { applyRow, hydrateAsset, parseRemotePayload } from "./life-hydration";
import { intentKey, lifeCollections, readLifePayload, readLifeSnapshot, withLifeRecords, type LifeCollection } from "./life-records";
import { lifeDB, lifeVersion, type LifeResolution } from "./store";

export async function listLifeConflicts() {
  const items = await syncDB.outbox.toArray();
  const seen = new Set<string>();
  const result = [];
  for (const item of items) {
    const collection = lifeCollections.find((value) => value === item.collection);
    if (!collection || item.state === "pending") continue;
    const identity = JSON.stringify([collection, item.id]);
    if (seen.has(identity)) continue;
    seen.add(identity);
    const key: [LifeCollection, string] = [collection, item.id];
    result.push({
      key: item.key,
      collection,
      id: item.id,
      local: await readLifePayload(collection, item.id),
      intentToken: (await lifeDB().intents.get(key))?.token,
      remote: await syncDB.remote.get(key),
    });
  }
  return result;
}

export type LifeConflict = Awaited<ReturnType<typeof listLifeConflicts>>[number];

/** Replay the second database transaction; its effects are idempotent. */
async function finishResolution(resolution: LifeResolution) {
  const db = lifeDB();
  const key = intentKey(resolution);
  await syncDB.transaction("rw", syncDB.outbox, syncDB.archive, syncDB.baseline, async () => {
    for (const id of resolution.keys) {
      const item = await syncDB.outbox.get(id);
      if (item && item.collection === resolution.collection && item.id === resolution.id) {
        await syncDB.archive.put({ ...item, archivedAt: Date.now() });
        await syncDB.outbox.delete(id);
      }
    }
    const baseline = await syncDB.baseline.get(key);
    if (!baseline || BigInt(baseline.revision) <= BigInt(resolution.remote.revision))
      await syncDB.baseline.put(resolution.remote);
  });
  await db.transaction("rw", db.resolutions, async () => {
    if ((await db.resolutions.get(key))?.token === resolution.token)
      await db.resolutions.delete(key);
  });
}

/** Called only with both LIFE and cloud locks held. */
export async function recoverLifeResolutions() {
  for (const resolution of await lifeDB().resolutions.toArray())
    await finishResolution(resolution);
}

async function commitResolution(conflict: LifeConflict, choice: "local" | "remote") {
  const db = lifeDB();
  const key: [LifeCollection, string] = [conflict.collection, conflict.id];
  const item = await syncDB.outbox.get(conflict.key);
  const remote = await syncDB.remote.get(key);
  if (!item || item.state === "pending" || item.collection !== conflict.collection ||
      item.id !== conflict.id || !remote || !conflict.remote ||
      canonical(remote) !== canonical(conflict.remote))
    throw new Error("Conflito alterado. Revise novamente.");
  if (!Number.isSafeInteger(Number(remote.revision)))
    throw new Error("Revisão inválida.");
  const payload = parseRemotePayload(remote, conflict.collection);
  if (payload && payload.id !== conflict.id) throw new Error("Identidade inválida.");
  if (choice === "local" && remote.deleted && conflict.local)
    throw new Error("Exclusão remota exige recuperação como nova lembrança.");
  const metadata = choice === "remote" && conflict.collection === "life_assets" && payload
    ? lifeAssetMetadata.parse(payload) : undefined;
  const legacy = metadata && legacyMetadata(metadata) ? await downloadLegacy(metadata) : undefined;
  const asset = legacy?.asset ?? (metadata ? await hydrateAsset(metadata) : undefined);
  const keys = (await syncDB.outbox.where("[collection+id]").equals(key).toArray()).map((row) => row.key);
  const resolution: LifeResolution = { collection: conflict.collection, id: conflict.id,
    token: crypto.randomUUID(), keys, remote };
  await withLifeRecords(async () => {
    const intent = await db.intents.get(key);
    if (intent?.token !== conflict.intentToken ||
        canonical(await readLifePayload(conflict.collection, conflict.id)) !== canonical(conflict.local))
      throw new Error("Versão local alterada. Revise novamente.");
    const snapshot = await readLifeSnapshot(conflict.collection, conflict.id);
    await db.versions.add(lifeVersion(conflict.collection, conflict.id, "conflict-local", snapshot));
    await db.versions.add(lifeVersion(conflict.collection, conflict.id, "conflict-remote", payload,
      { revision: remote.revision, remoteOnly: true, recoveryHashes: legacy?.hashes }));
    if (choice === "remote") {
      if (!(await applyRow(remote, conflict.collection, payload, asset)))
        throw new Error("Dependência local impede a resolução.");
      await db.intents.delete(key);
    } else {
      await db.intents.put({ collection: conflict.collection, id: conflict.id,
        token: crypto.randomUUID(), deleted: snapshot === null, verified: intent?.verified });
    }
    await db.resolutions.put(resolution);
  });
  await finishResolution(resolution);
}

export async function resolveLifeConflict(conflict: LifeConflict, choice: "local" | "remote") {
  if (!navigator.locks) throw new Error("Sincronização indisponível.");
  return navigator.locks.request("jardim-life-sync", async () => {
    if (!(await syncStatus()).ready || !(await reconcilePageSet(conflict.collection)))
      throw new Error("Leitura remota incompleta.");
    return navigator.locks.request("jardim-cloud-sync", async () => {
      await recoverLifeResolutions();
      await commitResolution(conflict, choice);
    });
  });
}
