import { contextSchema, entrySchema, lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import type { LifeAsset } from "./asset-domain";
import { lifeDB, type LifeVersion } from "./store";
import { withLifeRecords } from "./life-records";
import { hashLifeBlob, verifyLifeBlob } from "./life-integrity";

/** Restore as a new identity: no tombstone resurrection or immutable R2 overwrite. */
export async function restoreLifeVersion(version: LifeVersion) {
  const db = lifeDB();
  const stored = await db.versions.get(version.id);
  if (!stored?.snapshot) throw new Error("Versão indisponível.");
  const source = stored.snapshot;
  const id = crypto.randomUUID();
  const now = Date.now();
  let asset: LifeAsset | undefined;
  if (stored.collection === "life_assets") {
    if (stored.remoteOnly || !("blob" in source) || !(source.blob instanceof Blob))
      throw new Error("Binário não disponível nesta versão.");
    const metadata = lifeAssetMetadata.parse(source);
    const blob = source.blob;
    const original = "original" in source && source.original instanceof Blob ? source.original : undefined;
    if (metadata.sha256) await verifyLifeBlob(blob, metadata);
    if (blob.size !== metadata.size || (metadata.originalName && !original))
      throw new Error("Arquivo incompleto.");
    if (original && metadata.originalSha256)
      await verifyLifeBlob(original, { size: metadata.originalSize ?? original.size,
        mime: metadata.originalMime ?? original.type, sha256: metadata.originalSha256 });
    asset = { ...metadata, id, blob, original, sha256: await hashLifeBlob(blob),
      originalSha256: original ? await hashLifeBlob(original) : undefined,
      originalSize: original?.size, originalMime: original?.type, createdAt: now };
  }
  await withLifeRecords(async () => {
    if (!(await db.versions.get(stored.id))) throw new Error("Versão removida.");
    if (stored.collection === "life_entries") {
      const entry = entrySchema.parse(source);
      await db.entries.add({ ...entry, id, createdAt: now, updatedAt: now });
    } else if (stored.collection === "life_contexts") {
      const context = contextSchema.parse(source);
      if (context.kind === "relationship" && (await db.contexts.get(context.personId))?.kind !== "person")
        throw new Error("Pessoa indisponível.");
      await db.contexts.add({ ...context, id });
    } else {
      if (!asset || !(await db.entries.get(asset.entryId))) throw new Error("Lembrança indisponível.");
      await db.assets.add(asset);
    }
    await db.intents.add({ collection: stored.collection, id, token: crypto.randomUUID(), deleted: false });
  });
}

export async function discardLifeVersion(id: string) {
  await lifeDB().versions.delete(id);
}
