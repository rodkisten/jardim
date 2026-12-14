import { enhanceVoicePcm, encodeEnhancedPcm } from "./voiceNeural";
import { waveform } from "../../../utils/waveform";
import { cacheMetadata } from "../../../utils/media-cache";
import { draftMediaId } from "../../../utils/composer-cloud-media";

async function cacheEnhanced(blob: Blob, pcm: Float32Array) {
  try {
    await cacheMetadata(await draftMediaId(blob), { peaks: waveform(pcm, 64), duration: pcm.length / 48000, waveformVersion: 2 });
  } catch { /* Cache failure must not discard the recording. */ }
  return blob;
}

export async function enhanceRecordedVoice(original: Blob, strength: number, bitrate: number): Promise<Blob> {
  if (!strength || original.size > 11 * 1024 * 1024) return original;
  const context = new AudioContext({ sampleRate: 48000 });
  try {
    const decoded = await context.decodeAudioData(await original.arrayBuffer());
    if (decoded.sampleRate !== 48000 || decoded.duration > 600 || decoded.numberOfChannels !== 1) return original;
    const input = decoded.getChannelData(0);
    const pcm = await enhanceVoicePcm(input, 48000, strength);
    if (pcm === input) return original;
    const encoded = await encodeEnhancedPcm(pcm, bitrate);
    if (encoded) return await cacheEnhanced(encoded, pcm);
    if (44 + pcm.length * 2 > 11 * 1024 * 1024) return original;
    // Lossless PCM container avoids a second lossy encoding pass.
    const bytes = new ArrayBuffer(44 + pcm.length * 2);
    if (bytes.byteLength > 11 * 1024 * 1024) return original;
    const view = new DataView(bytes);
    const tag = (offset: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
    tag(0, "RIFF"); view.setUint32(4, bytes.byteLength - 8, true); tag(8, "WAVE"); tag(12, "fmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, 48000, true); view.setUint32(28, 96000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    tag(36, "data"); view.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), true);
    return await cacheEnhanced(new Blob([bytes], { type: "audio/wav" }), pcm);
  } finally { await context.close().catch(() => undefined); }
}
