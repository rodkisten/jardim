/** Shared mastering graph for both recording encoders. No speaker monitoring. */
import {
  masterDefaults,
  sanitizeMaster,
  type MasterSettings,
} from "./voiceMasterSettings"
export async function createVoiceStudio(
  stream: MediaStream,
  settings: MasterSettings = masterDefaults,
) {
  const config = sanitizeMaster(settings)
  const context = new AudioContext()
  try {
    await Promise.race([
      context.resume(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Studio resume timeout")), 1500),
      ),
    ])
    const source = context.createMediaStreamSource(stream)
    const highpass = context.createBiquadFilter()
    highpass.type = "highpass"
    highpass.frequency.value = config.highpass
    highpass.Q.value = 0.707
    const bass = context.createBiquadFilter()
    bass.type = "lowshelf"
    bass.frequency.value = 180
    bass.gain.value = config.bass
    const presence = context.createBiquadFilter()
    presence.type = "peaking"
    presence.frequency.value = 2800
    presence.Q.value = 0.8
    presence.gain.value = config.presence
    const compressor = context.createDynamicsCompressor()
    compressor.threshold.value = config.threshold
    compressor.knee.value = 18
    compressor.ratio.value = config.ratio
    compressor.attack.value = config.attack / 1000
    compressor.release.value = config.release / 1000
    const gain = context.createGain()
    gain.gain.value = 10 ** (config.gain / 20)
    const guard = context.createDynamicsCompressor()
    guard.threshold.value = -6
    guard.knee.value = 0
    guard.ratio.value = 20
    guard.attack.value = 0.001
    guard.release.value = 0.12
    const output = context.createMediaStreamDestination()
    output.channelCount = 1
    let adaptive: AudioWorkletNode | undefined
    let limiter: AudioWorkletNode | undefined
    try {
      await Promise.race([
        context.audioWorklet.addModule(
          new URL("./voice-dynamics.worklet.js", import.meta.url),
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Dynamics worklet timeout")), 1500),
        ),
      ])
      adaptive = new AudioWorkletNode(context, "jardim-voice-dynamics", {
        outputChannelCount: [1],
        processorOptions: { target: config.agcTarget, maxGain: config.agcMax },
      })
      limiter = new AudioWorkletNode(context, "jardim-voice-dynamics", {
        outputChannelCount: [1],
        processorOptions: { enabled: false },
      })
    } catch {
      adaptive?.disconnect()
      limiter?.disconnect()
      adaptive = undefined
      limiter = undefined
    }
    if (adaptive && limiter) {
      source
        .connect(highpass)
        .connect(adaptive)
        .connect(bass)
        .connect(presence)
        .connect(compressor)
        .connect(gain)
        .connect(limiter)
        .connect(output)
    } else {
      source
        .connect(highpass)
        .connect(bass)
        .connect(presence)
        .connect(compressor)
        .connect(gain)
        .connect(guard)
        .connect(output)
    }
    console.info("audio.dynamics.config", {
      adaptive: Boolean(adaptive),
      lookaheadMs: limiter ? 5 : 0,
      sampleRate: context.sampleRate,
    })
    return { context, stream: output.stream, adaptive, limiter, compressor }
  } catch (error) {
    await context.close().catch(() => undefined)
    throw error
  }
}
