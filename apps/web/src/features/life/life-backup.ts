import { z } from "zod";
import { contextSchema, entrySchema, lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { lifeDB, type LifeIntent, type LifeVersion } from "./store";
import type { LifeAsset } from "./asset-domain";
import { sealLifeBackup, openLifeBackup } from "./life-backup-format";
import { BackupMediaReader, BackupMediaWriter, backupHash, packedAsset } from "./life-backup-media";

const archivedVersion = z.object({
  collection: z.enum(["life_entries", "life_contexts", "life_assets"]),
  recordId: z.uuid(), entryId: z.uuid().optional(), createdAt: z.number().finite(),
  reason: z.enum(["edit", "delete", "hydration", "conflict-local", "conflict-remote", "legacy-recovery"]),
  snapshot: z.unknown(), media: packedAsset.optional(), remoteOnly: z.boolean().optional(),
  revision: z.string().regex(/^[1-9][0-9]*$/).optional(),
  recoveryHashes: z.object({ primary: backupHash, original: backupHash.optional() }).optional(),
});
const manifestSchema = z.object({
  format: z.literal(1), archiveId: z.uuid(), createdAt: z.number().finite(),
  entries: z.array(entrySchema).max(10000), contexts: z.array(contextSchema).max(10000),
  assets: z.array(packedAsset).max(10000), versions: z.array(archivedVersion).max(10000),
});
type Manifest = z.infer<typeof manifestSchema>;
type ArchivedVersion = z.infer<typeof archivedVersion>;

async function packVersion(version: LifeVersion, writer: BackupMediaWriter): Promise<ArchivedVersion> {
  const { snapshot, ...fields } = version;
  if (version.collection === "life_assets" && snapshot && "blob" in snapshot) {
    const media = await writer.pack(snapshot as LifeAsset);
    return { ...fields, snapshot: media.metadata, media };
  }
  return { ...fields, snapshot };
}

function uniqueIds(rows: { id: string }[]) {
  if (new Set(rows.map((row) => row.id)).size !== rows.length)
    throw new Error("Identidades duplicadas.");
}
function assertDependencies(manifest: Manifest) {
  uniqueIds(manifest.entries);
  uniqueIds(manifest.contexts);
  uniqueIds(manifest.assets.map((asset) => asset.metadata));
  const entries = new Set(manifest.entries.map((entry) => entry.id));
  const contexts = new Map(manifest.contexts.map((context) => [context.id, context]));
  if (manifest.assets.some((asset) => !entries.has(asset.metadata.entryId)) ||
      manifest.contexts.some((context) => context.kind === "relationship" && contexts.get(context.personId)?.kind !== "person"))
    throw new Error("Dependências ausentes.");
}

/** Snapshot is local only; never export outbox, sessions or credentials. */
export async function exportLifeBackup(password: string, includeHistory: boolean) {
  const db = lifeDB();
  const snapshot = await db.transaction("r", [db.entries, db.contexts, db.assets, db.versions], async () => ({
    entries: await db.entries.toArray(), contexts: await db.contexts.toArray(),
    assets: await db.assets.toArray(), versions: includeHistory ? await db.versions.toArray() : [],
  }));
  const writer = new BackupMediaWriter();
  const assets = [];
  const versions = [];
  for (const asset of snapshot.assets) assets.push(await writer.pack(asset));
  for (const version of snapshot.versions) versions.push(await packVersion(version, writer));
  const manifest = manifestSchema.parse({
    format: 1, archiveId: crypto.randomUUID(), createdAt: Date.now(),
    entries: snapshot.entries, contexts: snapshot.contexts, assets, versions,
  });
  assertDependencies(manifest);
  return sealLifeBackup(manifest, writer.parts, password);
}

function newIds() {
  const ids = new Map<string, string>();
  return (old: string) => {
    let id = ids.get(old);
    if (!id) { id = crypto.randomUUID(); ids.set(old, id); }
    return id;
  };
}
type Remap = ReturnType<typeof newIds>;

function remapMediaNode(value: unknown, assetId: Remap): unknown {
  if (Array.isArray(value)) return value.map((child) => remapMediaNode(child, assetId));
  if (!value || typeof value !== "object") return value;
  const node = value as Record<string, unknown>;
  const attrs = node.attrs;
  const media = node.type === "jardimMedia" && attrs && typeof attrs === "object"
    ? attrs as Record<string, unknown> : undefined;
  return {
    ...node,
    ...(Array.isArray(node.content) ? { content: remapMediaNode(node.content, assetId) } : {}),
    ...(media && typeof media.id === "string" ? { attrs: { ...media, id: assetId(media.id) } } : {}),
  };
}
function remapEntry(source: unknown, entryId: Remap, contextId: Remap, assetId: Remap) {
  const entry = entrySchema.parse(source);
  const narrative = entry.narrative.replace(
    /(!\[[^\]\r\n]*\]\(jardim-media:)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?=[?)])/gi,
    (_marker, prefix: string, id: string) => prefix + assetId(id),
  );
  return entrySchema.parse({
    ...entry, id: entryId(entry.id), contextIds: entry.contextIds.map(contextId),
    narrative, document: entry.document ? remapMediaNode(entry.document, assetId) : entry.document,
    investigation: entry.investigation ? {
      ...entry.investigation,
      sourceIds: entry.investigation.sourceIds.map(entryId),
      candidateId: entry.investigation.candidateId ? entryId(entry.investigation.candidateId) : "",
      filters: { ...entry.investigation.filters, contextId: entry.investigation.filters.contextId ? contextId(entry.investigation.filters.contextId) : "" },
    } : undefined,
  });
}
function remapContext(source: unknown, contextId: Remap) {
  const context = contextSchema.parse(source);
  return context.kind === "relationship"
    ? { ...context, id: contextId(context.id), personId: contextId(context.personId) }
    : { ...context, id: contextId(context.id) };
}

async function unpackVersions(manifest: Manifest, reader: BackupMediaReader, entryId: Remap, contextId: Remap, assetId: Remap) {
  const result: LifeVersion[] = [];
  for (const version of manifest.versions) {
    const { snapshot, media, ...fields } = version;
    const remap = version.collection === "life_entries" ? entryId : version.collection === "life_contexts" ? contextId : assetId;
    let value: LifeVersion["snapshot"] = null;
    if (snapshot !== null) {
      if (version.collection === "life_entries") value = remapEntry(snapshot, entryId, contextId, assetId);
      else if (version.collection === "life_contexts") value = remapContext(snapshot, contextId);
      else {
        const metadata = lifeAssetMetadata.parse(snapshot);
        if (metadata.id !== version.recordId || (media && media.metadata.id !== metadata.id))
          throw new Error("Identidade inválida.");
        if (!media && !version.remoteOnly) throw new Error("Binário da versão ausente.");
        const asset = media ? await reader.unpack(media, false) : metadata;
        value = { ...asset, id: assetId(asset.id), entryId: entryId(asset.entryId) };
      }
      if ("id" in value && value.id !== remap(version.recordId))
        throw new Error("Identidade da versão inválida.");
    } else if (media) throw new Error("Versão excluída com mídia.");
    if (media && version.collection !== "life_assets") throw new Error("Mídia inválida na versão.");
    result.push({ ...fields, id: crypto.randomUUID(), recordId: remap(version.recordId),
      entryId: version.entryId ? entryId(version.entryId) : undefined, snapshot: value });
  }
  return result;
}

export async function prepareLifeImport(file: Blob, password: string) {
  const opened = await openLifeBackup(file, password);
  const manifest = manifestSchema.parse(opened.manifest);
  assertDependencies(manifest);
  const entryId = newIds(), contextId = newIds(), assetId = newIds();
  const reader = new BackupMediaReader(opened.media);
  const entries = manifest.entries.map((entry) => remapEntry(entry, entryId, contextId, assetId));
  const contexts = manifest.contexts.map((context) => remapContext(context, contextId));
  const assets: LifeAsset[] = [];
  for (const packed of manifest.assets) {
    const asset = await reader.unpack(packed, true);
    assets.push({ ...asset, id: assetId(asset.id), entryId: entryId(asset.entryId) });
  }
  const versions = await unpackVersions(manifest, reader, entryId, contextId, assetId);
  reader.finish();
  return { archiveId: manifest.archiveId, entries, contexts, assets, versions };
}
export type PreparedLifeImport = Awaited<ReturnType<typeof prepareLifeImport>>;

export async function commitLifeImport(prepared: PreparedLifeImport) {
  const db = lifeDB();
  const key = "life-import:" + prepared.archiveId;
  const intents: LifeIntent[] = [];
  for (const [collection, rows] of [
    ["life_entries", prepared.entries], ["life_contexts", prepared.contexts], ["life_assets", prepared.assets],
  ] as const) {
    for (const row of rows)
      intents.push({ collection, id: row.id, token: crypto.randomUUID(), deleted: false });
  }
  return db.transaction("rw", [db.entries, db.contexts, db.assets, db.versions, db.intents, db.meta], async () => {
    if (await db.meta.get(key)) return false;
    // Add rather than put: an identity collision rolls back the entire import.
    await db.entries.bulkAdd(prepared.entries);
    await db.contexts.bulkAdd(prepared.contexts);
    await db.assets.bulkAdd(prepared.assets);
    await db.versions.bulkAdd(prepared.versions);
    await db.intents.bulkAdd(intents);
    await db.meta.add({ key, value: Date.now() });
    return true;
  });
}
