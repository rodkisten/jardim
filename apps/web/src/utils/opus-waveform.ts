import { Input, BlobSource, ALL_FORMATS, EncodedPacketSink } from "mediabunny";
import { waveformChannels } from "./waveform";

export async function decodeOpusWaveform(buffer: ArrayBuffer, signal: AbortSignal) {
  const input = new Input({ source: new BlobSource(new Blob([buffer])), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track || track.codec !== "opus") throw Error("Not Opus");
    const config = await track.getDecoderConfig();
    const channels = config?.numberOfChannels;
    if (channels !== 1 && channels !== 2) throw Error("Unsupported Opus channels");
    const description = config?.description;
    const header = description instanceof ArrayBuffer ? new Uint8Array(description) : ArrayBuffer.isView(description) ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength) : undefined;
    if (!header || header.length < 19 || String.fromCharCode(...header.slice(0, 8)) !== "OpusHead" || header[18] !== 0) throw Error("Unsupported Opus header");
    const preSkip = header[10] | (header[11] << 8);
    const { OpusMLDecoderWebWorker } = await import("@wasm-audio-decoders/opus-ml");
    const decoder = new OpusMLDecoderWebWorker({ channels, preSkip, speechQualityEnhancement: "none" });
    try {
      await decoder.ready;
      const chunks: Float32Array[][] = Array.from({ length: channels }, () => []);
      let samples = 0;
      for await (const packet of new EncodedPacketSink(track).packets()) {
        signal.throwIfAborted();
        const decoded = await decoder.decodeFrame(packet.data);
        if (decoded.errors.length) throw Error("Opus decode failed");
        samples += decoded.samplesDecoded;
        if (samples > 48000 * 600) throw Error("Opus duration limit");
        decoded.channelData.forEach((channel, index) => chunks[index]?.push(channel));
      }
      if (!samples) throw Error("Empty Opus");
      const pcm = chunks.map(parts => { const output = new Float32Array(samples); let offset = 0; for (const part of parts) { output.set(part, offset); offset += part.length; } return output; });
      return { peaks: waveformChannels(pcm, 64), duration: samples / 48000 };
    } finally { decoder.free(); }
  } finally { input.dispose(); }
}
