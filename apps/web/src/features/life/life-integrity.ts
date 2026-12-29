import { assetLimit } from "./asset-domain";

export function lifeMime(value: string) {
  return (value.split(";")[0] ?? "").toLowerCase();
}

export async function hashLifeBlob(blob: Blob) {
  if (!blob.size || blob.size > assetLimit)
    throw new Error("Tamanho de arquivo inválido.");
  const bytes = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function verifyLifeBlob(
  blob: Blob,
  expected: { size: number; mime: string; sha256?: string },
) {
  if (
    blob.size !== expected.size ||
    lifeMime(blob.type) !== lifeMime(expected.mime) ||
    !expected.sha256 ||
    (await hashLifeBlob(blob)) !== expected.sha256
  )
    throw new Error("Integridade de arquivo não confirmada.");
}
