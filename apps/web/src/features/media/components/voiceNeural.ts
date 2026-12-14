import { wrap, transfer, releaseProxy } from "comlink";
import { VoiceEncoder } from "./voiceEncoder";
import { createVoiceMuxer } from "./voiceMuxer";
import type { NeuralAudioApi } from "./voiceNeural.worker";

/** Offline enhancement only. Keep the original PCM intact on failure. */
export async function enhanceVoicePcm(input: Float32Array, sampleRate: number, strength = 0.15) {
  if (sampleRate !== 48000 || input.length > 48000 * 600 || strength <= 0) return input;
  const worker = new Worker(new URL("./voiceNeural.worker.ts", import.meta.url), { type: "module" });
  const remote = wrap<NeuralAudioApi>(worker);
  const copy = new Float32Array(input);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      remote.process(transfer(copy, [copy.buffer]), sampleRate, strength),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Neural processing timeout")), 60000); }),
    ]);
  } catch {
    return input;
  } finally {
    clearTimeout(timer);
    remote[releaseProxy]();
    worker.terminate();
  }
}
