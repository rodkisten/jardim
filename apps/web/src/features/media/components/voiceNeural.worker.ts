import { expose, transfer } from "comlink"
import { VoiceEncoder } from "./voiceEncoder"
import { createVoiceMuxer } from "./voiceMuxer"
import { Rnnoise } from "@shiguredo/rnnoise-wasm"
import { voiceActivity } from "./voiceActivity"
import { voiceSpectrum } from "./voiceSpectrum"
import {
  normalizeVoiceLoudness,
  integratedLoudness,
  estimatedPeak,
} from "./voiceLoudness"

let model: ReturnType<typeof Rnnoise.load> | undefined
const api = {
  async measure(pcm: Float32Array<ArrayBuffer>) {
    if (pcm.length > 48000 * 600)
      throw new Error("Audio exceeds processing budget")
    const metrics = {
      lufs: integratedLoudness(pcm),
      estimatedDbtp: 20 * Math.log10(estimatedPeak(pcm)),
      spectrum: voiceSpectrum(pcm),
      activity: voiceActivity(pcm),
    }
    let neural: {
      speechPercent: number
      meanProbability: number
      frames: number
    } | null = null
    try {
      model ??= Rnnoise.load()
      const state = (await model).createDenoiseState()
      const frame = new Float32Array(480)
      let frames = 0,
        active = 0,
        sum = 0
      try {
        for (let offset = 0; offset + 480 <= pcm.length; offset += 480) {
          for (let i = 0; i < 480; i++)
            frame[i] = Math.max(-1, Math.min(1, pcm[offset + i]!)) * 32767
          const probability: unknown = state.processFrame(frame)
          if (
            typeof probability !== "number" ||
            !Number.isFinite(probability) ||
            probability < 0 ||
            probability > 1
          )
            break
          frames++
          sum += probability
          if (probability >= 0.5) active++
        }
        if (frames === Math.floor(pcm.length / 480) && frames > 0)
          neural = {
            speechPercent: (100 * active) / frames,
            meanProbability: sum / frames,
            frames,
          }
      } finally {
        state.destroy()
      }
    } catch {
      model = undefined
    }
    return { ...metrics, neural }
  },
  normalize(pcm: Float32Array<ArrayBuffer>) {
    if (pcm.length > 48000 * 600)
      throw new Error("Audio exceeds processing budget")
    const metrics = normalizeVoiceLoudness(pcm)
    return transfer({ pcm, metrics }, [pcm.buffer])
  },
  async encode(
    pcm: Float32Array<ArrayBuffer>,
    bitrate: number,
  ): Promise<Blob | undefined> {
    if (
      typeof AudioEncoder === "undefined" ||
      !pcm.length ||
      pcm.length > 48000 * 600
    )
      return
    for (const codec of ["opus", "mp4a.40.2"] as const) {
      let encoder: VoiceEncoder | undefined
      try {
        const config = {
          codec,
          sampleRate: 48000,
          numberOfChannels: 1,
          bitrate: Math.max(64000, Math.min(256000, bitrate)),
        }
        if (!(await AudioEncoder.isConfigSupported(config)).supported) continue
        const muxer = await createVoiceMuxer(codec === "opus" ? "opus" : "aac")
        let failure: DOMException | undefined
        encoder = new VoiceEncoder(
          config,
          (chunk, metadata) => muxer.add(chunk, metadata),
          (error) => {
            failure = error
          },
        )
        for (let offset = 0; offset < pcm.length; offset += 4800) {
          if (failure) throw failure
          await encoder.push(pcm.slice(offset, offset + 4800))
        }
        await encoder.finish()
        if (failure) throw failure
        const blob = await muxer.finish()
        if (blob.size && blob.size <= 11 * 1024 * 1024) return blob
      } catch {
        /* Try the next supported codec. */
      } finally {
        encoder?.close()
      }
    }
  },
  async process(
    pcm: Float32Array<ArrayBuffer>,
    sampleRate: number,
    strength: number,
  ) {
    if (
      sampleRate !== 48000 ||
      pcm.length > 48000 * 600 ||
      !Number.isFinite(strength)
    )
      throw new Error("Unsupported neural audio input")
    const mix = Math.max(0, Math.min(1, strength))
    if (!mix) return transfer(pcm, [pcm.buffer])
    model ??= Rnnoise.load()
    const rnnoise = await model
    const state = rnnoise.createDenoiseState()
    const frame = new Float32Array(480)
    try {
      for (let offset = 0; offset < pcm.length; offset += frame.length) {
        frame.fill(0)
        const count = Math.min(frame.length, pcm.length - offset)
        for (let i = 0; i < count; i++)
          frame[i] = Math.max(-1, Math.min(1, pcm[offset + i])) * 32767
        state.processFrame(frame)
        for (let i = 0; i < count; i++) {
          const wet = frame[i] / 32767
          if (Number.isFinite(wet))
            pcm[offset + i] = Math.max(
              -1,
              Math.min(1, pcm[offset + i] * (1 - mix) + wet * mix),
            )
        }
      }
      return transfer(pcm, [pcm.buffer])
    } finally {
      state.destroy()
    }
  },
}
export type NeuralAudioApi = typeof api
expose(api)
