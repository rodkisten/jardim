import { z } from "zod";
import { lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { type LifeAsset } from "./asset-domain";
import { hashLifeBlob, lifeMime, verifyLifeBlob } from "./life-integrity";
import { lifeDB, type LifeIntent } from "./store";
import { intentKey } from "./life-records";

const receipt = z.object({
  id: z.uuid(),
  size: z.number().int().positive(),
  type: z.string(),
});

function mediaPath(id: string, original: boolean) {
  return (
    "/v2/life/media/" + encodeURIComponent(id) + (original ? "/original" : "")
  );
}

export async function downloadLifeBlob(id: string, original = false) {
  const response = await fetch(mediaPath(id, original), {
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error("Arquivo remoto indisponível.");
  return response.blob();
}

async function uploadBlob(id: string, blob: Blob, originalName?: string) {
  const type = lifeMime(blob.type);
  const headers = new Headers({ "Content-Type": type });
  if (originalName)
    headers.set("X-Media-Original-Name", encodeURIComponent(originalName));
  const response = await fetch(mediaPath(id, Boolean(originalName)), {
    method: "PUT",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    headers,
    body: blob,
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error("Upload indisponível.");
  const result = receipt.parse(await response.json());
  if (result.id !== id || result.size !== blob.size || result.type !== type)
    throw new Error("Confirmação de upload inválida.");
}

async function confirmPart(
  intent: LifeIntent,
  blob: Blob,
  part: "primary" | "original",
  originalName?: string,
  allowed: () => boolean = () => true,
) {
  const db = lifeDB();
  const key = intentKey(intent);
  const hash = await hashLifeBlob(blob);
  const current = await db.intents.get(key);
  if (current?.token !== intent.token)
    throw new Error("Arquivo local alterado.");
  if (current.verified?.[part] === hash) return hash;
  if (!allowed()) throw new Error("Sincronização interrompida.");
  await uploadBlob(intent.id, blob, originalName);
  if (!allowed()) throw new Error("Sincronização interrompida.");
  const downloaded = await downloadLifeBlob(intent.id, part === "original");
  await verifyLifeBlob(downloaded, {
    size: blob.size,
    mime: blob.type,
    sha256: hash,
  });
  await db.transaction("rw", db.intents, async () => {
    const latest = await db.intents.get(key);
    if (latest?.token !== intent.token)
      throw new Error("Arquivo local alterado.");
    await db.intents.put({
      ...latest,
      verified: { ...latest.verified, [part]: hash },
    });
  });
  return hash;
}

export async function uploadLifeAsset(asset: LifeAsset, intent: LifeIntent, allowed: () => boolean = () => true) {
  const sha256 = await confirmPart(intent, asset.blob, "primary", undefined, allowed);
  const originalSha256 = asset.original
    ? await confirmPart(
        intent,
        asset.original,
        "original",
        asset.originalName || asset.name,
        allowed,
      )
    : undefined;
  const metadata = lifeAssetMetadata.parse({
    ...asset,
    mime: lifeMime(asset.blob.type),
    sha256,
    originalName: asset.original ? asset.originalName || asset.name : undefined,
    originalSha256,
    originalSize: asset.original?.size,
    originalMime: asset.original && lifeMime(asset.original.type),
  });
  const db = lifeDB();
  await db.transaction("rw", db.assets, db.intents, async () => {
    if ((await db.intents.get(intentKey(intent)))?.token !== intent.token)
      throw new Error("Arquivo local alterado.");
    await db.assets.put({ ...asset, ...metadata });
  });
  return metadata;
}
