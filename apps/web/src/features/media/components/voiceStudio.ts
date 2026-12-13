/** Shared mastering graph for both recording encoders. No speaker monitoring. */
export async function createVoiceStudio(stream: MediaStream) {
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
    const presence = context.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 2800;
    presence.Q.value = 0.8;
    presence.gain.value = 1.5;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.knee.value = 18;
    compressor.ratio.value = 2;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.18;
    const guard = context.createDynamicsCompressor();
    guard.threshold.value = -3;
    guard.knee.value = 0;
    guard.ratio.value = 12;
    guard.attack.value = 0.003;
    guard.release.value = 0.08;
    const output = context.createMediaStreamDestination();
    output.channelCount = 1;
    source.connect(highpass).connect(presence).connect(compressor).connect(guard).connect(output);
    return { context, stream: output.stream };
  } catch (error) {
    await context.close().catch(() => undefined);
    throw error;
  }
}
