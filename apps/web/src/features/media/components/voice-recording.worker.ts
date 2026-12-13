import { VoiceEncoder } from "./voiceEncoder";
import { createVoiceMuxer } from "./voiceMuxer";

type Request =
  | { type: "init"; sampleRate: number; bitrate: number }
  | { type: "pcm"; buffer: ArrayBuffer }
  | { type: "flush" }
  | { type: "cancel" };

let encoder: VoiceEncoder | undefined;
let muxer: Awaited<ReturnType<typeof createVoiceMuxer>> | undefined;
let closed = false;
let pending = Promise.resolve();

function fail(error: unknown) {
  if (closed) return;
  closed = true;
  encoder?.close();
  self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Audio encoding failed" });
}

async function handle(message: Request) {
  if (closed) return;
  switch (message.type) {
    case "init": {
      if (encoder) throw new Error("Already initialized");
      for (const codec of ["opus", "mp4a.40.2"] as const) {
        const config = { codec, sampleRate: message.sampleRate, numberOfChannels: 1, bitrate: message.bitrate };
        const support = await AudioEncoder.isConfigSupported(config).catch(() => undefined);
        if (!support?.supported) continue;
        const target = await createVoiceMuxer(codec === "opus" ? "opus" : "aac");
        muxer = target;
        encoder = new VoiceEncoder(config, (chunk, metadata) => {
          try { target.add(chunk, metadata); } catch (error) { fail(error); }
        }, fail);
        self.postMessage({ type: "ready", codec });
        return;
      }
      throw new Error("No supported native audio encoder");
    }
    case "pcm":
      if (!encoder) throw new Error("Encoder not initialized");
      await encoder.push(new Float32Array(message.buffer));
      if (!closed) self.postMessage({ type: "ack" });
      break;
    case "flush": {
      if (!encoder || !muxer) throw new Error("Encoder not initialized");
      await encoder.finish();
      if (closed) return;
      const blob = await muxer.finish();
      if (closed) return;
      closed = true;
      self.postMessage({ type: "complete", blob });
      break;
    }
    case "cancel":
      closed = true;
      encoder?.close();
      break;
  }
}

self.onmessage = (event: MessageEvent<Request>) => {
  if (event.data.type === "cancel") {
    closed = true;
    encoder?.close();
    return;
  }
  pending = pending.then(() => handle(event.data)).catch(fail);
};
