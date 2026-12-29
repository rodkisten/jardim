export type AssetKind = "image" | "video" | "audio" | "document";

export interface LifeAsset {
  id: string;
  entryId: string;
  kind: AssetKind;
  name: string;
  mime: string;
  blob: Blob;
  original?: Blob;
  originalName?: string;
  sha256?: string;
  originalSha256?: string;
  originalSize?: number;
  originalMime?: string;
  size: number;
  modifiedAt: number;
  createdAt: number;
}

export const assetLimit = 50 * 1024 * 1024;

export function classifyAsset(file: File): AssetKind {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return "document";
}
