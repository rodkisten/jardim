import { expose, transfer } from "comlink";
import { Rnnoise } from "@shiguredo/rnnoise-wasm";

let model: ReturnType<typeof Rnnoise.load> | undefined;
const api = {
  async process(pcm: Float32Array<ArrayBuffer>, sampleRate: number, strength: number) {
    if (sampleRate !== 48000 || pcm.length > 48000 * 600 || !Number.isFinite(strength)) throw new Error("Unsupported neural audio input");
    const mix = Math.max(0, Math.min(1, strength));
    if (!mix) return transfer(pcm, [pcm.buffer]);
    model ??= Rnnoise.load();
    const rnnoise = await model;
    const state = rnnoise.createDenoiseState();
    const frame = new Float32Array(480);
    try {
      for (let offset = 0; offset < pcm.length; offset += frame.length) {
        frame.fill(0);
        const count = Math.min(frame.length, pcm.length - offset);
        for (let i = 0; i < count; i++) frame[i] = Math.max(-1, Math.min(1, pcm[offset + i])) * 32767;
        state.processFrame(frame);
        for (let i = 0; i < count; i++) {
          const wet = frame[i] / 32767;
          if (Number.isFinite(wet)) pcm[offset + i] = Math.max(-1, Math.min(1, pcm[offset + i] * (1 - mix) + wet * mix));
        }
      }
      return transfer(pcm, [pcm.buffer]);
    } finally {
      state.destroy();
    }
  },
};
export type NeuralAudioApi = typeof api;
expose(api);
