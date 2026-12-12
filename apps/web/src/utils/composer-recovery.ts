import type { ComposerSnapshot } from "./composer-store";

// Encode in bounded chunks to avoid exceeding the JS argument stack on mobile.
async function encode(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 12288)
    chunks.push(
      btoa(String.fromCharCode(...bytes.subarray(offset, offset + 12288))),
    );
  return { type: blob.type, base64: chunks.join("") };
}
export async function exportComposerRecovery(snapshot: ComposerSnapshot) {
  const attachments = [];
  for (const { blob, original, ...metadata } of snapshot.attachments)
    attachments.push({
      ...metadata,
      blob: await encode(blob),
      original: original ? await encode(original) : undefined,
    });
  const payload = {
    format: "jardim-composer-recovery",
    version: 1,
    exportedAt: new Date().toISOString(),
    snapshot: { ...snapshot, attachments },
  };
  return new Blob([JSON.stringify(payload)], { type: "application/json" });
}
