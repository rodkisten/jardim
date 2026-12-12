import type { ComposerAttachment } from "./composer-store";

export async function draftMediaId(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
  );
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export type DraftMediaManifest = {
  id: string;
  name: string;
  lastModified: number;
  mediaId: string;
  originalId?: string;
  originalName?: string;
};

async function upload(blob: Blob, original = false) {
  const id = await draftMediaId(blob);
  const response = await fetch(
    "/v2/media/" + id + (original ? "/original" : ""),
    {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": blob.type },
      body: blob,
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok)
    throw new Error("Draft attachment upload failed: " + response.status);
  return id;
}

export async function uploadDraftAttachments(
  attachments: ComposerAttachment[],
  allowed: () => boolean,
): Promise<DraftMediaManifest[]> {
  const manifest: DraftMediaManifest[] = [];
  for (const item of attachments) {
    if (!allowed() || !item.id || item.optimizing)
      throw new Error("Draft attachment not ready");
    const mediaId = await upload(item.blob);
    if (!allowed()) throw new Error("Draft synchronization interrupted");
    const originalId = item.original
      ? await upload(item.original, true)
      : undefined;
    manifest.push({
      id: item.id,
      name: item.name,
      lastModified: item.lastModified,
      mediaId,
      originalId,
      originalName: item.originalName,
    });
  }
  if (!allowed()) throw new Error("Draft synchronization interrupted");
  return manifest;
}

async function download(id: string, original = false) {
  const response = await fetch(
    "/v2/media/" + encodeURIComponent(id) + (original ? "/original" : ""),
    {
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok)
    throw new Error("Draft attachment unavailable: " + response.status);
  const blob = await response.blob();
  if ((await draftMediaId(blob)) !== id)
    throw new Error("Draft attachment integrity mismatch");
  return blob;
}

export async function restoreDraftAttachments(
  manifest: DraftMediaManifest[],
): Promise<ComposerAttachment[]> {
  return Promise.all(
    manifest.map(async (item) => ({
      id: item.id,
      name: item.name,
      lastModified: item.lastModified,
      blob: await download(item.mediaId),
      original: item.originalId
        ? await download(item.originalId, true)
        : undefined,
      originalName: item.originalName,
    })),
  );
}
