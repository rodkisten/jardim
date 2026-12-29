import { assetLimit, classifyAsset, type LifeAsset } from "./asset-domain";
import { lifeDB } from "./store";

export async function importAssets(entryId: string, files: File[]) {
  const assets = files.map((file): LifeAsset => {
    if (!file.size || file.size > assetLimit) {
      throw new Error("Arquivo vazio ou maior que 50 MiB.");
    }
    return {
      id: crypto.randomUUID(),
      entryId,
      kind: classifyAsset(file),
      name: file.name,
      mime: file.type,
      blob: file,
      size: file.size,
      modifiedAt: file.lastModified,
      createdAt: Date.now(),
    };
  });
  const db = lifeDB();
  await db.transaction("rw", db.entries, db.assets, async () => {
    if (!(await db.entries.get(entryId))) {
      throw new Error("Lembrança não encontrada.");
    }
    await db.assets.bulkAdd(assets);
  });
}

export async function removeAsset(id: string) {
  await lifeDB().assets.delete(id);
}
