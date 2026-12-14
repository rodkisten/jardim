import {describe,it,expect} from "vitest";
import {adaptiveVoiceGain} from "../apps/web/src/features/media/components/voiceAdaptiveGain";
describe("adaptive gain",()=>{
it("preserves silence",()=>expect(adaptiveVoiceGain(new Float32Array(48000)).every(x=>x===0)).toBe(true));
it("boosts quiet sustained signal within limit",()=>{const pcm=new Float32Array(96000).fill(.005);const out=adaptiveVoiceGain(pcm,-20,12);expect(out[95999]).toBeGreaterThan(.01);expect(out[95999]).toBeLessThan(.021);});
it("attenuates sustained loud signal",()=>expect(adaptiveVoiceGain(new Float32Array(48000).fill(.8))[47999]).toBeLessThan(.3));
});
