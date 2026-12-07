export function decodePreviewImage(value: unknown): Blob | undefined {
  if (typeof value !== 'string' || value.length > 1_398_160) return undefined;
  const match =
    /^data:(image\/(?:jpeg|png|webp|avif|gif|svg\+xml|x-icon|vnd\.microsoft\.icon));base64,([A-Za-z0-9+/=]+)$/.exec(
      value,
    );
  if (!match) return undefined;
  try {
    const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
    return bytes.length && bytes.length <= 1048576
      ? new Blob([bytes], { type: match[1] })
      : undefined;
  } catch {
    return undefined;
  }
}
const reported = new Set<string>();
export function reportPreview(
  host: string,
  source: 'blob' | 'http',
  result: 'loaded' | 'image_error',
  width?: number,
  height?: number,
) {
  const key = [host, source, result, width, height].join(':');
  if (reported.has(key)) return;
  if (reported.size >= 100) return;
  reported.add(key);
  void fetch('/v2/preview-diagnostics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ host, source, result, width, height }),
    keepalive: true,
  }).catch(() => {
    reported.delete(key);
  });
}
