import { z } from "zod";
import { lifeAssetMetadata } from "@rodkisten/jardim-contracts/life";
import { hashLifeBlob, lifeMime, verifyLifeBlob } from "./life-integrity";
import { backupLimit } from "./life-backup-format";
import { assetLimit, type LifeAsset } from "./asset-domain";

export const backupHash = z.string().regex(/^[a-f0-9]{64}$/);
const partSchema = z.object({
  offset: z.number().int().nonnegative(),
  size: z.number().int().positive().max(assetLimit),
  mime: z.string().min(1).max(255),
  sha256: backupHash,
});
export const packedAsset = z.object({
  metadata: lifeAssetMetadata, primary: partSchema, original: partSchema.optional(),
});
type Part = z.infer<typeof partSchema>;
type PackedAsset = z.infer<typeof packedAsset>;

export class BackupMediaWriter {
  readonly parts: Blob[] = [];
  private offset = 0;
  private async append(blob: Blob, expected: { size?: number; mime?: string; sha256?: string }): Promise<Part> {
    const mime = lifeMime(blob.type);
    if (!mime || (expected.size !== undefined && expected.size !== blob.size) ||
        (expected.mime !== undefined && lifeMime(expected.mime) !== mime))
      throw new Error("Metadados incompatíveis.");
    if (this.offset + blob.size > backupLimit) throw new Error("Backup excede 64 MiB.");
    const sha256 = await hashLifeBlob(blob);
    if (expected.sha256 && expected.sha256 !== sha256) throw new Error("Mídia corrompida.");
    const part = { offset: this.offset, size: blob.size, mime, sha256 };
    this.parts.push(blob);
    this.offset += blob.size;
    return part;
  }

  async pack(asset: LifeAsset): Promise<PackedAsset> {
    const metadata = lifeAssetMetadata.parse(asset);
    if (!(asset.blob instanceof Blob) || (metadata.originalName && !asset.original))
      throw new Error("Mídia incompleta.");
    const primary = await this.append(asset.blob, metadata);
    const original = asset.original ? await this.append(asset.original, {
      size: metadata.originalSize, mime: metadata.originalMime, sha256: metadata.originalSha256,
    }) : undefined;
    return {
      metadata: { ...metadata, originalName: original ? metadata.originalName || metadata.name : undefined,
        originalSize: original?.size, originalMime: original?.mime },
      primary, original,
    };
  }
}

export class BackupMediaReader {
  private offset = 0;
  constructor(private readonly media: Blob) {}
  private async read(part: Part) {
    if (part.offset !== this.offset || part.size > this.media.size - this.offset)
      throw new Error("Índice de mídia inválido.");
    const blob = this.media.slice(this.offset, this.offset + part.size, part.mime);
    await verifyLifeBlob(blob, part);
    this.offset += part.size;
    return blob;
  }

  async unpack(packed: PackedAsset, newIdentity: boolean): Promise<LifeAsset> {
    const { metadata, primary, original: originalPart } = packed;
    if (metadata.size !== primary.size || lifeMime(metadata.mime) !== primary.mime ||
        (metadata.sha256 && metadata.sha256 !== primary.sha256) ||
        Boolean(metadata.originalName) !== Boolean(originalPart))
      throw new Error("Manifesto incompatível.");
    if (originalPart && (metadata.originalSize !== originalPart.size ||
        metadata.originalMime !== originalPart.mime ||
        (metadata.originalSha256 && metadata.originalSha256 !== originalPart.sha256)))
      throw new Error("Manifesto do original incompatível.");
    const blob = await this.read(primary);
    const original = originalPart ? await this.read(originalPart) : undefined;
    return { ...metadata, blob, original,
      sha256: newIdentity ? primary.sha256 : metadata.sha256,
      originalSha256: newIdentity ? originalPart?.sha256 : metadata.originalSha256 };
  }

  finish() {
    if (this.offset !== this.media.size) throw new Error("Bytes sem referência.");
  }
}
