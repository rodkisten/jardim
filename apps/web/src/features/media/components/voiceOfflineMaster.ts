import {sanitizeMaster,type MasterSettings} from "./voiceMasterSettings";
/** Offline equivalent of the static live mastering stages. AGC is handled separately. */
export async function offlineMaster(input:Float32Array,settings:MasterSettings){
  const config=sanitizeMaster(settings);
  const ctx=new OfflineAudioContext(1,input.length,48000);
  const buffer=ctx.createBuffer(1,input.length,48000);
  buffer.copyToChannel(new Float32Array(input),0);
  const source=ctx.createBufferSource();source.buffer=buffer;
  const hp=ctx.createBiquadFilter();hp.type="highpass";hp.frequency.value=config.highpass;hp.Q.value=.707;
  const bass=ctx.createBiquadFilter();bass.type="lowshelf";bass.frequency.value=180;bass.gain.value=config.bass;
  const presence=ctx.createBiquadFilter();presence.type="peaking";presence.frequency.value=2800;presence.Q.value=.8;presence.gain.value=config.presence;
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=config.threshold;comp.knee.value=18;comp.ratio.value=config.ratio;comp.attack.value=config.attack/1000;comp.release.value=config.release/1000;
  const gain=ctx.createGain();gain.gain.value=10**(config.gain/20);
  source.connect(hp).connect(bass).connect(presence).connect(comp).connect(gain).connect(ctx.destination);
  source.start();
  return (await ctx.startRendering()).getChannelData(0);
}
