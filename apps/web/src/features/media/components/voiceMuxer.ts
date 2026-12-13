import {
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacket,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from "mediabunny";

// Serialize packet writes and propagate muxing errors at finalization.
export async function createVoiceMuxer(codec: "opus" | "aac") {
  const target = new BufferTarget();
  const output = new Output({
    format: codec === "opus" ? new WebMOutputFormat() : new Mp4OutputFormat(),
    target,
  });
  const source = new EncodedAudioPacketSource(codec);
  output.addAudioTrack(source);
  await output.start();
  let pending = Promise.resolve();
  let failure: unknown;
  let finished = false;

  return {
    add(chunk: EncodedAudioChunk, metadata?: EncodedAudioChunkMetadata) {
      if (finished) throw new Error("Voice muxer already finalized");
      const packet = EncodedPacket.fromEncodedChunk(chunk);
      pending = pending
        .then(async () => {
          if (failure) return;
          await source.add(packet, metadata);
        })
        .catch((error: unknown) => {
          failure = error;
        });
    },
    async finish() {
      if (finished) throw new Error("Voice muxer already finalized");
      finished = true;
      try {
        await pending;
        if (failure) throw failure;
        await output.finalize();
        if (!target.buffer) throw new Error("Empty voice container");
        return new Blob([target.buffer], {
          type: codec === "opus" ? "audio/webm" : "audio/mp4",
        });
      } catch (error) {
        await output.cancel().catch(() => undefined);
        throw error;
      }
    },
  };
}
