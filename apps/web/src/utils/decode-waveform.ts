import { waveform } from "./waveform";

const MAX_AUDIO_BYTES = 12 * 1024 * 1024;

async function readAudio(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw Error("Audio unavailable");
  const limit = Number(response.headers.get("Content-Length"));
  if (limit > MAX_AUDIO_BYTES) {
    await response.body.cancel();
    throw Error("Audio too large");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_AUDIO_BYTES) throw Error("Audio too large");
      chunks.push(new Uint8Array(value));
    }
    return new Blob(chunks).arrayBuffer();
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

/** Decode actual samples without starting audio playback or changing the original. */
export async function decodeWaveform(
  url: string,
  signal: AbortSignal,
  blob?: Blob,
) {
  if (blob && blob.size > MAX_AUDIO_BYTES) throw Error("Audio too large");
  const bytes = blob ? await blob.arrayBuffer() : await readAudio(url, signal);
  signal.throwIfAborted();
  // Offline decoding at a lower sample rate bounds the waveform analysis cost.
  const context = new OfflineAudioContext(1, 1, 12000);
  const decoded = await context.decodeAudioData(bytes);
  signal.throwIfAborted();
  return {
    peaks: waveform(decoded.getChannelData(0), 64),
    duration: decoded.duration,
  };
}
