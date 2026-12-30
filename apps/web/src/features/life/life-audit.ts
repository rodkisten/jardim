import { contextSchema, entrySchema, lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { syncDB } from "../../utils/cloud-sync";
import { canonical } from "../../utils/cloud-sync-equality";
import { reconcilePageSet, syncStatus } from "../../utils/cloud-sync-orchestrator";
import { lifeDB } from "./store";
import { lifeCollections, sameLifePayload, type LifeCollection, type LifePayload } from "./life-records";
import { parseRemotePayload } from "./life-hydration";
import { downloadLifeBlob } from "./life-upload";
import { lifeMime, verifyLifeBlob } from "./life-integrity";
import { assetLimit, type LifeAsset } from "./asset-domain";
import { isLife } from "./life-maintenance";

const identity = (row: { collection: string; id: string }) => JSON.stringify([row.collection, row.id]);
const sampleSize = 5;
function validPart(blob: Blob | undefined, size?: number, mime?: string) {
  return blob instanceof Blob && blob.size > 0 && blob.size <= assetLimit &&
    (size === undefined || blob.size === size) && (mime === undefined || lifeMime(blob.type) === lifeMime(mime));
}
async function auditLocalMedia(assets: LifeAsset[]) {
  let damaged = 0, legacy = 0, checked = 0, hashFailures = 0;
  for (const asset of assets) {
    if (!lifeAssetMetadata.safeParse(asset).success || !validPart(asset.blob, asset.size, asset.mime) ||
        ((asset.originalName || asset.original) && !validPart(asset.original, asset.originalSize, asset.originalMime))) {
      damaged++;
      continue;
    }
    if (!asset.sha256 || (asset.original && !asset.originalSha256)) { legacy++; continue; }
    if (checked >= sampleSize) continue;
    checked++;
    try {
      await verifyLifeBlob(asset.blob, asset);
      if (asset.original) await verifyLifeBlob(asset.original, {
        size: asset.originalSize ?? asset.original.size, mime: asset.originalMime ?? asset.original.type,
        sha256: asset.originalSha256,
      });
    } catch { hashFailures++; }
  }
  return { damaged, legacy, checked, hashFailures };
}
async function auditCache(local: Map<string, LifePayload>, protectedIds: Set<string>) {
  const remote = (await syncDB.remote.toArray()).filter(isLife);
  const baselines = (await syncDB.baseline.toArray()).filter(isLife);
  const baseline = new Map(baselines.map((row) => [identity(row), row]));
  const known = new Set(remote.map(identity));
  let invalidRemote = 0, missingLocal = 0, divergence = 0, tombstoneLocal = 0, baselineDrift = 0;
  for (const row of remote) {
    const key = identity(row);
    const collection = lifeCollections.find((value) => value === row.collection);
    if (!collection) continue;
    try {
      const payload = parseRemotePayload(row, collection);
      if (payload && payload.id !== row.id) throw new Error("Identidade inválida.");
    } catch { invalidRemote++; continue; }
    const record = local.get(key);
    if (row.deleted && record) tombstoneLocal++;
    else if (!row.deleted && !record) missingLocal++;
    else if (record && !sameLifePayload(row, record)) divergence++;
    if (baseline.has(key) && canonical(baseline.get(key)) !== canonical(row)) baselineDrift++;
  }
  let untracked = 0;
  for (const key of local.keys()) if (!known.has(key) && !protectedIds.has(key)) untracked++;
  return { remote: remote.length, baselines: baselines.length, invalidRemote, missingLocal, divergence, tombstoneLocal, baselineDrift, untracked };
}

export async function auditLifeLocal() {
  const db = lifeDB();
  const snapshot = await db.transaction("r", [db.entries, db.contexts, db.assets, db.intents, db.resolutions, db.versions], async () => ({
    entries: await db.entries.toArray(), contexts: await db.contexts.toArray(), assets: await db.assets.toArray(),
    intents: await db.intents.toArray(), resolutions: await db.resolutions.toArray(), versions: await db.versions.count(),
  }));
  const queue = (await syncDB.outbox.toArray()).filter(isLife);
  const archived = await syncDB.archive.filter(isLife).count();
  const protectedIds = new Set([...snapshot.intents, ...snapshot.resolutions, ...queue].map(identity));
  const local = new Map<string, LifePayload>();
  let invalidLocal = 0;
  const add = (collection: LifeCollection, id: string, payload: LifePayload | null) => {
    if (payload) local.set(identity({ collection, id }), payload);
    else invalidLocal++;
  };
  for (const entry of snapshot.entries) {
    const data = entrySchema.safeParse(entry);
    add("life_entries", entry.id, data.success ? data.data : null);
  }
  for (const context of snapshot.contexts) {
    const data = contextSchema.safeParse(context);
    add("life_contexts", context.id, data.success ? data.data : null);
  }
  for (const asset of snapshot.assets) {
    const data = lifeAssetMetadata.safeParse(asset);
    add("life_assets", asset.id, data.success ? data.data : null);
  }
  const entryIds = new Set(snapshot.entries.map((entry) => entry.id));
  const contexts = new Map(snapshot.contexts.map((context) => [context.id, context]));
  const missingLinks = snapshot.assets.filter((asset) => !entryIds.has(asset.entryId)).length +
    snapshot.contexts.filter((context) => context.kind === "relationship" && contexts.get(context.personId)?.kind !== "person").length +
    snapshot.entries.filter((entry) => (entry.contextIds ?? []).some((id) => !contexts.has(id))).length;
  const intentMismatch = snapshot.intents.filter((intent) => intent.deleted === local.has(identity(intent))).length;
  return {
    entries: snapshot.entries.length, contexts: snapshot.contexts.length, assets: snapshot.assets.length,
    versions: snapshot.versions, intents: snapshot.intents.length, resolutions: snapshot.resolutions.length,
    pending: queue.filter((item) => item.state === "pending").length,
    conflicts: queue.filter((item) => item.state !== "pending").length,
    archived, invalidLocal, missingLinks, intentMismatch,
    ...await auditCache(local, protectedIds), ...await auditLocalMedia(snapshot.assets),
  };
}
async function sampleRemoteMedia() {
  const rows = (await syncDB.remote.where("collection").equals("life_assets").toArray()).filter((row) => !row.deleted);
  let checked = 0, failures = 0, legacy = 0;
  for (const row of rows) {
    const parsed = lifeAssetMetadata.safeParse(row.payload);
    if (!parsed.success || parsed.data.id !== row.id) continue;
    const asset = parsed.data;
    if (!asset.sha256 || (asset.originalName && (!asset.originalSha256 || !asset.originalSize || !asset.originalMime))) {
      legacy++; continue;
    }
    if (checked >= sampleSize) continue;
    checked++;
    try {
      await verifyLifeBlob(await downloadLifeBlob(asset.id), asset);
      if (asset.originalName && asset.originalSize && asset.originalMime)
        await verifyLifeBlob(await downloadLifeBlob(asset.id, true), {
          size: asset.originalSize, mime: asset.originalMime, sha256: asset.originalSha256,
        });
    } catch { failures++; }
  }
  return { checked, failures, legacy };
}
/** Only explicit authenticated reads; no upload, deletion or hydration. */
export async function auditLifeRemote() {
  if (!navigator.locks) throw new Error("Bloqueios indisponíveis.");
  return navigator.locks.request("jardim-life-sync", async () => {
    if (!(await syncStatus()).ready) return { state: "unavailable" as const };
    for (const collection of lifeCollections)
      if (!(await reconcilePageSet(collection))) return { state: "partial" as const };
    return navigator.locks.request("jardim-cloud-sync", async () => ({
      state: "read" as const, local: await auditLifeLocal(), media: await sampleRemoteMedia(),
    }));
  });
}
