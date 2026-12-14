import { enhanceVoicePcm, encodeEnhancedPcm } from "./voiceNeural";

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
    if (encoded) return encoded;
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
    return new Blob([bytes], { type: "audio/wav" });
  } finally { await context.close().catch(() => undefined); }
}
