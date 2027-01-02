import { lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { readSyncPage, syncDB, type Remote } from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";
import { syncStatus } from "../../utils/cloud-sync-orchestrator";
import { lifeDB } from "./store";
import { readLifePayload, sameLifePayload, type LifeCollection, type LifePayload } from "./life-records";
import { downloadLifeBlob } from "./life-upload";
import { verifyLifeBlob } from "./life-integrity";

export type PersistenceState =
  | "local" | "pending" | "conflict" | "divergent" | "remote-only" | "confirmed" | "absent";

type RecordReport = {
  id: string;
  state: PersistenceState;
  revision?: string;
};

type MediaReport = RecordReport & {
  name: string;
  integrity?: "verified" | "failed" | "unavailable";
};

async function recordReport(
  collection: LifeCollection,
  id: string,
  local: LifePayload | null,
  remote: Remote | undefined,
  cached: boolean,
): Promise<RecordReport> {
  const key: [LifeCollection, string] = [collection, id];
  const db = lifeDB();
  const [queue, intent, resolution, baseline] = await Promise.all([
    syncDB.outbox.where("[collection+id]").equals(key).toArray(),
    db.intents.get(key),
    db.resolutions.get(key),
    syncDB.baseline.get(key),
  ]);
  const result = (state: PersistenceState): RecordReport => ({ id, state, revision: remote?.revision });
  if (resolution || queue.some((item) => item.state !== "pending")) return result("conflict");
  if (queue.length || intent) return result(remote || queue.length ? "pending" : "local");
  if (!local) return result(remote && !remote.deleted ? "remote-only" : "absent");
  if (!remote) return result(baseline ? "divergent" : "local");
  if (!sameLifePayload(remote, local) || (cached && canonical(remote) !== canonical(baseline)))
    return result("divergent");
  return result("confirmed");
}

async function localMemory(id: string) {
  const db = lifeDB();
  const entry = await db.entries.get(id);
  const text = await readLifePayload("life_entries", id);
  const rows = await db.assets.where("entryId").equals(id).toArray();
  const assets = new Map(rows.map((asset) => [asset.id, lifeAssetMetadata.parse(asset)]));
  const ocr = entry?.narrative.split("\n").filter((line) => line.startsWith("Texto reconhecido · ")).length ?? 0;
  return { text, assets, ocr };
}

async function describeMedia(
  local: Awaited<ReturnType<typeof localMemory>>,
  remotes: ReadonlyMap<string, Remote>,
  cached: boolean,
) {
  const ids = new Set([...local.assets.keys(), ...remotes.keys()]);
  const media: MediaReport[] = [];
  for (const id of [...ids].sort()) {
    const asset = local.assets.get(id);
    const remote = remotes.get(id);
    const report = await recordReport("life_assets", id, asset ?? null, remote, cached);
    if (report.state === "absent") continue;
    const remoteName = remote?.payload?.name;
    media.push({ ...report, name: asset?.name ?? (typeof remoteName === "string" ? remoteName : "Mídia") });
  }
  return media;
}

/** Cached acknowledgement only, never proof of a current remote read or R2 hash. */
async function cachedReport(id: string, local: Awaited<ReturnType<typeof localMemory>>) {
  const remote = await syncDB.remote.get(["life_entries", id]);
  const rows = await syncDB.remote.where("collection").equals("life_assets").toArray();
  const mediaRows = new Map(rows.filter((row) => row.payload?.entryId === id).map((row) => [row.id, row]));
  const entry = await recordReport("life_entries", id, local.text, remote, true);
  const media = await describeMedia(local, mediaRows, true);
  return {
    entry, media, ocr: local.ocr,
    signature: canonical({ text: local.text, assets: [...local.assets.entries()].sort(([a], [b]) => a.localeCompare(b)), entry, media }),
  };
}

export async function memoryPersistence(id: string) {
  return cachedReport(id, await localMemory(id));
}

async function freshRows(
  collection: LifeCollection,
  match: (row: Remote) => boolean,
  signal: AbortSignal,
  unique = false,
) {
  const rows = new Map<string, Remote>();
  let cursor = "";
  for (let page = 0; page < 20; page++) {
    signal.throwIfAborted();
    const result = await readSyncPage(collection, cursor);
    for (const item of result.records) {
      const row = { ...item, collection };
      if (match(row)) rows.set(row.id, row);
    }
    if ((unique && rows.size) || result.nextAfterId === null) return rows;
    cursor = result.nextAfterId;
  }
  throw new Error("Leitura remota incompleta.");
}

async function verifyRemoteMedia(row: Remote) {
  const asset = lifeAssetMetadata.parse(row.payload);
  if (asset.id !== row.id || !asset.sha256 ||
    (asset.originalName && (!asset.originalSha256 || !asset.originalSize || !asset.originalMime)))
    return "unavailable" as const;
  try {
    await verifyLifeBlob(await downloadLifeBlob(asset.id), asset);
    if (asset.originalName && asset.originalSize && asset.originalMime)
      await verifyLifeBlob(await downloadLifeBlob(asset.id, true), {
        size: asset.originalSize, mime: asset.originalMime, sha256: asset.originalSha256,
      });
    return "verified" as const;
  } catch {
    return "failed" as const;
  }
}

/** Fresh authenticated reads only. No upload, hydration, repairs or baseline mutation. */
export async function verifyMemoryPersistence(
  id: string,
  signal: AbortSignal,
  progress: (done: number, total: number) => void,
) {
  if (!navigator.locks) throw new Error("Bloqueios indisponíveis.");
  return navigator.locks.request("jardim-life-sync", { signal }, async () => {
    if (!(await syncStatus()).ready) throw new Error("Banco indisponível.");
    const local = await localMemory(id);
    const before = await cachedReport(id, local);
    const entries = await freshRows("life_entries", (row) => row.id === id, signal, true);
    const mediaRows = await freshRows("life_assets", (row) => row.payload?.entryId === id || local.assets.has(row.id), signal);
    const entry = await recordReport("life_entries", id, local.text, entries.get(id), false);
    const media = await describeMedia(local, mediaRows, false);
    progress(0, media.length);
    for (const [index, item] of media.entries()) {
      signal.throwIfAborted();
      const row = mediaRows.get(item.id);
      if (row && !row.deleted && item.state === "confirmed")
        item.integrity = await verifyRemoteMedia(row);
      progress(index + 1, media.length);
    }
    signal.throwIfAborted();
    if ((await memoryPersistence(id)).signature !== before.signature)
      throw new Error("Estado local alterado; verifique novamente.");
    return { signature: before.signature, entry, media, ocr: local.ocr, checkedAt: Date.now() };
  });
}
