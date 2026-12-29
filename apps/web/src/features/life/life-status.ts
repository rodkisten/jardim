import Dexie from "dexie";
import { syncDB } from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";
import { lifeDB, type LifeEntry } from "./store";
import { readLifePayload, sameLifePayload, type LifeCollection } from "./life-records";

export async function memorySyncStatus(entry: LifeEntry) {
  const db = lifeDB();
  const keys: [LifeCollection, string][] = [["life_entries", entry.id]];
  for (const id of entry.contextIds ?? []) keys.push(["life_contexts", id]);
  const assets = await db.assets.where("entryId").equals(entry.id).toArray();
  const ids = new Set(assets.map((asset) => asset.id));
  const historyKeys = await db.versions.where("[entryId+recordId]")
    .between([entry.id, Dexie.minKey], [entry.id, Dexie.maxKey], true, true).keys();
  for (const key of historyKeys)
    if (Array.isArray(key) && typeof key[1] === "string" && key[1] !== entry.id) ids.add(key[1]);
  for (const row of await syncDB.remote.where("collection").equals("life_assets").toArray())
    if (row.payload?.entryId === entry.id) ids.add(row.id);
  for (const id of ids) keys.push(["life_assets", id]);

  let pending = false;
  let localOnly = false;
  let incomplete = false;
  for (const key of keys) {
    const queue = await syncDB.outbox.where("[collection+id]").equals(key).toArray();
    if (queue.some((item) => item.state !== "pending")) return "Conflito";
    if (queue.length || await db.resolutions.get(key)) pending = true;
    const intent = await db.intents.get(key);
    const remote = await syncDB.remote.get(key);
    const baseline = await syncDB.baseline.get(key);
    const local = await readLifePayload(...key);
    if (intent) {
      if (remote || queue.length) pending = true;
      else localOnly = true;
    } else if (remote && (!sameLifePayload(remote, local) || canonical(remote) !== canonical(baseline)))
      incomplete = true;
    else if (local && !baseline) localOnly = true;
    else if (local && !remote) incomplete = true;
  }
  if (incomplete) return "Recuperação pendente";
  if (pending) return "Sincronização pendente";
  if (localOnly) return "Só neste dispositivo";
  return "Sincronizada na última leitura";
}
