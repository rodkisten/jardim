/** Convert the versioned server envelope to the existing player contract. */
export function parseServerWaveform(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const data = value as Record<string, unknown>;
  const { peaks, durationMs } = data;
  if (data.schemaVersion !== 1 || typeof durationMs !== "number" ||
      !Number.isFinite(durationMs) || durationMs <= 0 || durationMs > 1800000 ||
      !Array.isArray(peaks) || peaks.length !== 1024 ||
      !peaks.every((p) => Number.isInteger(p) && p >= 0 && p <= 255)) return undefined;
  const reduced = Array.from({ length: 64 }, (_, i) =>
    Math.max(...peaks.slice(i * 16, (i + 1) * 16)) / 255);
  return { peaks: reduced, duration: durationMs / 1000 };
}

export async function readServerWaveform(url: string, signal: AbortSignal) {
  try {
    const target = new URL(url, window.location.href);
    if (target.protocol !== "https:" && target.protocol !== "http:") return undefined;
    target.searchParams.set("waveform", "1");
    const response = await fetch(target, { signal, redirect: "error" });
    if (!response.ok || !response.headers.get("Content-Type")?.startsWith("application/json")) {
      await response.body?.cancel();
      return undefined;
    }
    return parseServerWaveform(await response.json());
  } catch { return undefined; }
}
