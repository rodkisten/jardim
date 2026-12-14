/** Shared mastering graph for both recording encoders. No speaker monitoring. */
import { masterDefaults, sanitizeMaster, type MasterSettings } from "./voiceMasterSettings";
export async function createVoiceStudio(stream: MediaStream, settings: MasterSettings = masterDefaults) {
  const config = sanitizeMaster(settings);
  const context = new AudioContext();
  try {
    await Promise.race([
      context.resume(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Studio resume timeout")), 1500)),
    ]);
    const source = context.createMediaStreamSource(stream);
    const highpass = context.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 70;
    highpass.Q.value = 0.707;
    const bass = context.createBiquadFilter();
    bass.type = "lowshelf";
    bass.frequency.value = 180;
    bass.gain.value = config.bass;
    const presence = context.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 2800;
    presence.Q.value = 0.8;
    presence.gain.value = config.presence;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = config.threshold;
    compressor.knee.value = 18;
    compressor.ratio.value = config.ratio;
    compressor.attack.value = config.attack / 1000;
    compressor.release.value = config.release / 1000;
    const gain = context.createGain();
    gain.gain.value = 10 ** (config.gain / 20);
    const guard = context.createDynamicsCompressor();
    guard.threshold.value = -3;
    guard.knee.value = 0;
    guard.ratio.value = 12;
    guard.attack.value = 0.003;
    guard.release.value = 0.08;
    const output = context.createMediaStreamDestination();
    output.channelCount = 1;
    source.connect(highpass).connect(bass).connect(presence).connect(compressor).connect(gain).connect(guard).connect(output);
    return { context, stream: output.stream };
  } catch (error) {
    await context.close().catch(() => undefined);
    throw error;
  }
}
