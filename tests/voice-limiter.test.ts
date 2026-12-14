import {describe,it,expect} from "vitest";
import {limitVoicePeaks,estimatedPeak,normalizeVoiceLoudness} from "../apps/web/src/features/media/components/voiceLoudness";
describe("offline limiter",()=>{
it("controls a transient without changing length",()=>{const pcm=new Float32Array(48000).fill(.1);pcm[24000]=2;expect(limitVoicePeaks(pcm)).toBeGreaterThan(6);expect(pcm[24000]).toBeLessThan(.8);expect(pcm.length).toBe(48000);expect(pcm[0]).toBeCloseTo(.1);});
it("preserves silence",()=>{const pcm=new Float32Array(48000);expect(limitVoicePeaks(pcm)).toBeCloseTo(0);expect(estimatedPeak(pcm)).toBe(0);});
it("guards interpolated peaks",()=>{const pcm=Float32Array.from({length:48000},(_,i)=>.05*Math.sin(i*.2));pcm[24000]=1;normalizeVoiceLoudness(pcm);expect(estimatedPeak(pcm)).toBeLessThanOrEqual(10**(-1.5/20)+1e-6);});
});
