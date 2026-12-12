import { fetchPreviewResource, normalizeUrl } from "./link-preview";
import { storePreviewAsset } from "./preview-assets";

function rasterType(bytes: Uint8Array): string | null {
  const starts = (...signature: number[]) =>
    signature.every((byte, i) => bytes[i] === byte);
  const ascii = (offset: number, length: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + length));
  if (starts(255, 216, 255)) return "image/jpeg";
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (["GIF87a", "GIF89a"].includes(ascii(0, 6))) return "image/gif";
  if (ascii(4, 4) === "ftyp" && ["avif", "avis"].includes(ascii(8, 4)))
    return "image/avif";
  return null;
}

/** Fetch bounded raster assets, validate their signature and store immutable bytes. */
export async function cachePreviewImage(env: Env, rawUrl?: string) {
  if (!rawUrl) return undefined;
  const target = normalizeUrl(rawUrl);
  if (!target || target.protocol !== "https:") return undefined;
  try {
    const { response } = await fetchPreviewResource(target, fetch, {
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif",
      },
    });
    const limit = 2 * 1024 * 1024;
    if (
      !response.ok ||
      !response.body ||
      Number(response.headers.get("content-length")) > limit
    ) {
      await response.body?.cancel();
      return undefined;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > limit) {
          await reader.cancel();
          return undefined;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const type = rasterType(bytes);
    if (!type) return undefined;
    return (await storePreviewAsset(env, bytes, type)) ?? undefined;
  } catch {
    console.warn("metadata.asset_failed");
    return undefined;
  }
}
