import {describe,it,expect} from "vitest";
import {voiceActivity} from "../apps/web/src/features/media/components/voiceActivity";
describe("energy activity",()=>{
it("does not classify silence as active",()=>expect(voiceActivity(new Float32Array(48000)).activePercent).toBe(0));
it("detects contrasting energy",()=>{const pcm=new Float32Array(48000);pcm.fill(.1,24000);expect(voiceActivity(pcm).activePercent).toBe(50);});
});
