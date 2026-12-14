import { waveformChannels } from "./waveform";

const MAX_AUDIO_BYTES = 12 * 1024 * 1024;

type WebkitAudio = typeof window & {
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
  webkitAudioContext?: typeof AudioContext;
};

export async function decodeWaveform(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error("Audio unavailable");
  if (Number(response.headers.get("Content-Length")) > MAX_AUDIO_BYTES) {
    await response.body?.cancel();
    throw Error("Audio exceeds waveform limit");
  }
  const buffer = await response.arrayBuffer();
  signal.throwIfAborted();
  if (!buffer.byteLength || buffer.byteLength > MAX_AUDIO_BYTES)
    throw Error("Invalid audio size");

  // Offline decoding does not require playback or an unlocked audio output on iOS.
  const browser = window as WebkitAudio;
  const Offline =
    browser.OfflineAudioContext ?? browser.webkitOfflineAudioContext;
  const Live = browser.AudioContext ?? browser.webkitAudioContext;
  let live: AudioContext | undefined;
  try {
    if (!Offline && !Live) throw Error("Web Audio unavailable");
    const context = Offline ? new Offline(1, 1, 44100) : (live = new Live());
    const decoded = await context.decodeAudioData(buffer.slice(0));
    signal.throwIfAborted();
    const channels = Array.from(
      { length: decoded.numberOfChannels },
      (_, index) => decoded.getChannelData(index),
    );
    const peaks = waveformChannels(channels, 64);
    if (
      !peaks.length ||
      !Number.isFinite(decoded.duration) ||
      decoded.duration <= 0
    )
      throw Error("Empty decoded audio");
    return { peaks, duration: decoded.duration };
  } catch (error) {
    signal.throwIfAborted();
    try { return await (await import("./opus-waveform")).decodeOpusWaveform(buffer, signal); } catch { throw error; }
  } finally {
    if (live) void live.close().catch(() => undefined);
  }
}
