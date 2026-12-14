import { draftMediaId } from "../../../utils/composer-cloud-media";
import { cacheMetadata } from "../../../utils/media-cache";

export async function cacheCapturedWaveform(blob: Blob, envelope: number[], intervalMs = 80) {
  if (!blob.size || envelope.length < 2 || envelope.length >= 45000 || !Number.isFinite(intervalMs) || intervalMs <= 0) return;
  if (envelope.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) return;
  const peaks = Array.from({ length: 64 }, (_, index) => {
    const start = Math.floor(index * envelope.length / 64);
    const end = Math.max(start + 1, Math.floor((index + 1) * envelope.length / 64));
    let peak = 0;
    for (let i = start; i < end; i++) peak = Math.max(peak, envelope[i] ?? 0);
    return peak;
  });
  await cacheMetadata(await draftMediaId(blob), { peaks, duration: envelope.length * intervalMs / 1000, waveformVersion: 2 });
}
