import { z } from "zod";
import { type LifeAsset } from "./asset-domain";

const receipt = z.object({
  id: z.uuid(),
  size: z.number().int().positive(),
  type: z.string(),
});

async function uploadBlob(id: string, blob: Blob, originalName?: string) {
  const type = blob.type.split(";")[0].toLowerCase();
  const path = "/v2/life/media/" + id + (originalName ? "/original" : "");
  const headers = new Headers({ "Content-Type": type });
  if (originalName)
    headers.set("X-Media-Original-Name", encodeURIComponent(originalName));
  const response = await fetch(path, {
    method: "PUT",
    credentials: "same-origin",
    cache: "no-store",
    headers,
    body: blob,
    signal: AbortSignal.timeout(120000),
  });
  if (!response.ok) throw new Error("Upload indisponível.");
  const result = receipt.parse(await response.json());
  if (result.id !== id || result.size !== blob.size || result.type !== type)
    throw new Error("Confirmação de upload inválida.");
}

export async function uploadLifeAsset(asset: LifeAsset) {
  await uploadBlob(asset.id, asset.blob);
  if (asset.original)
    await uploadBlob(
      asset.id,
      asset.original,
      asset.originalName || asset.name,
    );
}
