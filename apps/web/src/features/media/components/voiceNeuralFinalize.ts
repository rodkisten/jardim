import {
  enhanceVoicePcm,
  encodeEnhancedPcm,
  normalizeVoicePcm,
  measureVoicePcm,
} from "./voiceNeural"
import { offlineMaster } from "./voiceOfflineMaster"
import type { MasterSettings } from "./voiceMasterSettings"
import { waveform } from "../../../utils/waveform"
import { cacheMetadata } from "../../../utils/media-cache"
import { draftMediaId } from "../../../utils/composer-cloud-media"

function rms(pcm: Float32Array) {
  let sum = 0
  for (const sample of pcm) {
    if (!Number.isFinite(sample)) return NaN
    sum += sample * sample
  }
  return Math.sqrt(sum / Math.max(1, pcm.length))
}

function preservesSignal(original: Float32Array, candidate: Float32Array) {
  const before = rms(original)
  const after = rms(candidate)
  return (
    Number.isFinite(before) &&
    Number.isFinite(after) &&
    candidate.length > 0 &&
    (before < 0.0001 || after >= before * 0.15)
  )
}

async function cacheEnhanced(blob: Blob, pcm: Float32Array) {
  try {
    await cacheMetadata(await draftMediaId(blob), {
      peaks: waveform(pcm, 64),
      duration: pcm.length / 48000,
      waveformVersion: 2,
    })
  } catch {
    /* Cache failure must not discard the recording. */
  }
  return blob
}

export async function enhanceRecordedVoice(
  original: Blob,
  strength: number,
  bitrate: number,
  normalize = false,
  onMetrics?: (metrics: Record<string, unknown>) => void,
  master?: MasterSettings,
): Promise<Blob> {
  if ((!strength && !normalize) || original.size > 11 * 1024 * 1024)
    return original
  const context = new AudioContext({ sampleRate: 48000 })
  try {
    const decoded = await context.decodeAudioData(await original.arrayBuffer())
    if (
      decoded.sampleRate !== 48000 ||
      decoded.duration > 600 ||
      decoded.numberOfChannels > 2
    )
      return original
    const input = new Float32Array(decoded.length)
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const channel = decoded.getChannelData(c)
      for (let i = 0; i < input.length; i++)
        input[i] = input[i]! + channel[i]! / decoded.numberOfChannels
    }
    let metrics: Record<string, unknown> | undefined
    let pcm = await enhanceVoicePcm(input, 48000, strength)
    if (!preservesSignal(input, pcm)) pcm = input
    if (master) pcm = await offlineMaster(pcm, master)
    if (normalize) {
      const result = await normalizeVoicePcm(pcm)
      if (result && preservesSignal(input, result.pcm)) {
        pcm = result.pcm
        metrics = {
          ...result.metrics,
          stage: "pre-encode",
          target: -16,
          peakType: "estimated-4x",
        }
        onMetrics?.(metrics)
      }
    }
    if (pcm === input) return original
    const encoded = await encodeEnhancedPcm(pcm, bitrate)
    if (encoded) {
      try {
        const verified = await context.decodeAudioData(
          await encoded.arrayBuffer(),
        )
        const output = verified.getChannelData(0)
        if (
          Math.abs(verified.duration - decoded.duration) < 0.25 &&
          preservesSignal(pcm, output)
        ) {
          if (normalize)
            onMetrics?.({
              ...metrics,
              postEncode: await measureVoicePcm(output),
            })
          return await cacheEnhanced(encoded, output)
        }
      } catch {
        /* Fall back to PCM rather than publish an unplayable container. */
      }
    }
    if (44 + pcm.length * 2 > 11 * 1024 * 1024) return original
    // Lossless PCM container avoids a second lossy encoding pass.
    const bytes = new ArrayBuffer(44 + pcm.length * 2)
    if (bytes.byteLength > 11 * 1024 * 1024) return original
    const view = new DataView(bytes)
    const tag = (offset: number, value: string) => {
      for (let i = 0; i < value.length; i++)
        view.setUint8(offset + i, value.charCodeAt(i))
    }
    tag(0, "RIFF")
    view.setUint32(4, bytes.byteLength - 8, true)
    tag(8, "WAVE")
    tag(12, "fmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, 48000, true)
    view.setUint32(28, 96000, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    tag(36, "data")
    view.setUint32(40, pcm.length * 2, true)
    for (let i = 0; i < pcm.length; i++)
      view.setInt16(
        44 + i * 2,
        Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767),
        true,
      )
    return await cacheEnhanced(new Blob([bytes], { type: "audio/wav" }), pcm)
  } catch {
    return original
  } finally {
    await context.close().catch(() => undefined)
  }
}
