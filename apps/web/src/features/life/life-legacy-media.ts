import type { LifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { detachedBlob } from "@rodkisten/jardim-local-db";
import { assetLimit } from "./asset-domain";
import { hashLifeBlob, lifeMime, verifyLifeBlob } from "./life-integrity";
import { downloadLifeBlob } from "./life-upload";

export function legacyMetadata(asset: LifeAssetMetadata) {
  return !asset.sha256 || Boolean(asset.originalName &&
    (!asset.originalSha256 || !asset.originalMime || !asset.originalSize));
}

async function checkedPart(blob: Blob, expected: { size?: number; mime?: string; sha256?: string }) {
  if (!blob.size || blob.size > assetLimit || !lifeMime(blob.type) ||
      (expected.size !== undefined && expected.size !== blob.size) ||
      (expected.mime !== undefined && lifeMime(expected.mime) !== lifeMime(blob.type)))
    throw new Error("Metadados da mídia incompatíveis.");
  if (expected.sha256)
    await verifyLifeBlob(blob, { size: blob.size, mime: blob.type, sha256: expected.sha256 });
  return hashLifeBlob(blob);
}

export async function downloadLegacy(asset: LifeAssetMetadata) {
  const blob = await downloadLifeBlob(asset.id);
  const primary = await checkedPart(blob, asset);
  let original: Blob | undefined;
  let originalHash: string | undefined;
  if (asset.originalName) {
    const source = await downloadLifeBlob(asset.id, true);
    originalHash = await checkedPart(source, { size: asset.originalSize, mime: asset.originalMime, sha256: asset.originalSha256 });
    original = await detachedBlob(source);
  }
  return {
    asset: { ...asset, blob: await detachedBlob(blob), original },
    hashes: { primary, original: originalHash },
  };
}

