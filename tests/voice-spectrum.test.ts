import {describe,it,expect} from "vitest";
import {voiceSpectrum} from "../apps/web/src/features/media/components/voiceSpectrum";
describe("voice spectrum",()=>{
  it("locates a 2 kHz tone",()=>{
    const pcm=Float32Array.from({length:48000},(_,i)=>Math.sin(2*Math.PI*2000*i/48000));
    const bands=voiceSpectrum(pcm);
    expect(bands[3]).toBeGreaterThan(99);
    expect(bands.reduce((a,b)=>a+b,0)).toBeCloseTo(100);
  });
  it("returns zero energy for silence",()=>expect(voiceSpectrum(new Float32Array(2048))).toEqual([0,0,0,0,0,0]));
});
