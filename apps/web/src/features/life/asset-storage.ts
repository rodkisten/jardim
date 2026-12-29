import { assetLimit, classifyAsset, type LifeAsset } from "./asset-domain";
import { lifeDB } from "./store";
import { detachedBlob } from "@rodkisten/jardim-local-db";
import { optimizeImage } from "../../utils/image-compression";

export async function importAssets(
  entryId: string,
  files: File[],
  recordingId?: string,
) {
  if (
    recordingId &&
    (files.length !== 1 || !files[0]?.type.startsWith("audio/"))
  ) {
    throw new Error("Gravação inválida.");
  }
  const assets = await Promise.all(
    files.map(async (file): Promise<LifeAsset> => {
      if (!file.size || file.size > assetLimit) {
        throw new Error("Arquivo vazio ou maior que 50 MiB.");
      }
      const optimized = file.type.startsWith("image/")
        ? await optimizeImage(file).catch(() => undefined)
        : undefined;
      const blob = await detachedBlob(optimized?.file ?? file);
      const original =
        optimized?.file !== file && optimized
          ? await detachedBlob(file)
          : undefined;
      return {
        id: recordingId ?? crypto.randomUUID(),
        entryId,
        kind: classifyAsset(file),
        name: optimized?.file.name ?? file.name,
        mime: blob.type,
        blob,
        original,
        originalName: original ? file.name : undefined,
        size: blob.size,
        modifiedAt: file.lastModified,
        createdAt: Date.now(),
      };
    }),
  );
  const db = lifeDB();
  await db.transaction("rw", db.entries, db.assets, db.intents, async () => {
    if (!(await db.entries.get(entryId))) {
      throw new Error("Lembrança não encontrada.");
    }
    if (recordingId) {
      const existing = await db.assets.get(recordingId);
      if (existing) {
        if (existing.entryId !== entryId || existing.kind !== "audio") {
          throw new Error("Identificador de gravação em conflito.");
        }
        return;
      }
    }
    await db.assets.bulkAdd(assets);
    await db.intents.bulkPut(
      assets.map((asset) => ({
        collection: "life_assets" as const,
        id: asset.id,
        token: crypto.randomUUID(),
        deleted: false,
      })),
    );
  });
  return assets.map((asset) => asset.id);
}

export async function removeAsset(id: string) {
  const db = lifeDB();
  await db.transaction("rw", db.assets, db.intents, async () => {
    await db.intents.put({
      collection: "life_assets",
      id,
      token: crypto.randomUUID(),
      deleted: true,
    });
    await db.assets.delete(id);
  });
}
