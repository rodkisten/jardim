import { wrap, transfer, releaseProxy } from "comlink";
import type { NeuralAudioApi } from "./voiceNeural.worker";

export async function encodeEnhancedPcm(pcm: Float32Array, bitrate: number) {
  const worker = new Worker(new URL("./voiceNeural.worker.ts", import.meta.url), { type: "module" });
  const remote = wrap<NeuralAudioApi>(worker);
  const copy = new Float32Array(pcm);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      remote.encode(transfer(copy, [copy.buffer]), bitrate),
      new Promise<undefined>((resolve) => { timer = setTimeout(resolve, 30000); }),
    ]);
  } catch { return undefined; }
  finally { clearTimeout(timer); remote[releaseProxy](); worker.terminate(); }
}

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
