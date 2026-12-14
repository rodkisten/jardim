import { describe, expect, it } from "vitest";
import { integratedLoudness, normalizeVoiceLoudness } from "../apps/web/src/features/media/components/voiceLoudness";
describe("mono loudness",()=>{
  it("ignores silence",()=>expect(integratedLoudness(new Float32Array(48000))).toBe(-Infinity));
  it("measures a 1 kHz reference tone",()=>{
    const pcm=Float32Array.from({length:96000},(_,i)=>0.1*Math.sin(2*Math.PI*1000*i/48000));
    expect(integratedLoudness(pcm)).toBeCloseTo(-23,0);
    const result=normalizeVoiceLoudness(pcm);
    expect(result.after).toBeCloseTo(-16,1);
  });
  it("respects sample peak ceiling",()=>{
    const pcm=Float32Array.from({length:48000},(_,i)=>i===0?1:0.01*Math.sin(i));
    normalizeVoiceLoudness(pcm);
    expect(Math.abs(pcm[0]!)).toBeLessThanOrEqual(0.842);
  });
});
