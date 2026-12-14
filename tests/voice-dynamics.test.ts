import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

function processor(enabled = true) {
  type Processor = { process: (inputs: Float32Array[][], outputs: Float32Array[][]) => boolean };
  let Constructor: (new (options: unknown) => Processor) | undefined;
  const source = readFileSync(new URL("../apps/web/src/features/media/components/voice-dynamics.worklet.js", import.meta.url), "utf8");
  runInNewContext(source, {
    AudioWorkletProcessor: class {},
    sampleRate: 48000,
    registerProcessor: (_name: string, ctor: typeof Constructor) => { Constructor = ctor; },
  });
  if (!Constructor) throw new Error("Processor not registered");
  return new Constructor({ processorOptions: { enabled } });
}

function render(p: ReturnType<typeof processor>, amplitude: number, blocks: number) {
  let peak = 0;
  let energy = 0;
  let count = 0;
  for (let block = 0; block < blocks; block++) {
    const input = Float32Array.from({ length: 128 }, (_, i) => amplitude * Math.sin((block * 128 + i) * 2 * Math.PI * 440 / 48000));
    const output = new Float32Array(128);
    p.process([[input]], [[output]]);
    if (block >= blocks / 2) for (const sample of output) {
      expect(Number.isFinite(sample)).toBe(true);
      peak = Math.max(peak, Math.abs(sample));
      energy += sample * sample;
      count++;
    }
  }
  return { peak, rms: Math.sqrt(energy / count) };
}
describe("voice dynamics", () => {
  it("preserves digital silence", () => {
    expect(render(processor(), 0, 20).peak).toBe(0);
  });
  it("raises quiet sustained speech-like signals", () => {
    expect(render(processor(), 0.04, 900).rms).toBeGreaterThan(0.04);
  });
  it("attenuates sustained loud signals", () => {
    expect(render(processor(), 0.8, 900).rms).toBeLessThan(0.3);
  });
  it("bounds sample peaks with adaptive gain disabled", () => {
    expect(render(processor(false), 2, 40).peak).toBeLessThanOrEqual(10 ** (-1.5 / 20) + 0.000001);
  });
});
