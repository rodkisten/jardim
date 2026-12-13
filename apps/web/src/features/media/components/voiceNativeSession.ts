import { VoiceTransport } from "./voiceTransport";

export async function createNativeVoiceSession(context: AudioContext, stream: MediaStream, bitrate: number) {
  await context.audioWorklet.addModule(new URL("./voice-pcm.worklet.js", import.meta.url));
  const source = context.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(context, "jardim-voice-pcm");
  const worker = new Worker(new URL("./voice-recording.worker.ts", import.meta.url), { type: "module" });
  const transport = new VoiceTransport(worker);
  let failed = false;
  let resolveResult: (blob: Blob | undefined) => void = () => {};
  const result = new Promise<Blob | undefined>((resolve) => { resolveResult = resolve; });
  let ready: (ok: boolean) => void = () => {};
  const initialized = new Promise<boolean>((resolve) => { ready = resolve; });
  let finishing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function cancel() {
    if (failed) return;
    failed = true;
    clearTimeout(timer);
    node.port.onmessage = null;
    node.port.close();
    source.disconnect();
    node.disconnect();
    transport.cancel();
    ready(false);
    resolveResult(undefined);
  }
  worker.onerror = cancel;
  worker.onmessageerror = cancel;
  worker.onmessage = ({ data }) => {
    if (data.type === "ready") ready(true);
    else if (data.type === "ack") transport.acknowledge();
    else if (data.type === "error") cancel();
    else if (data.type === "complete") {
      if (data.blob instanceof Blob && data.blob.size) resolveResult(data.blob);
      cancel();
    }
  };
  node.onprocessorerror = cancel;
  node.port.onmessage = ({ data }) => {
    try {
      if (data.type === "pcm") transport.push(new Float32Array(data.buffer));
      else if (data.type === "drained" && data.reason === "flush" && finishing) transport.finish();
    } catch { cancel(); }
  };
  timer = setTimeout(cancel, 2000);
  worker.postMessage({ type: "init", sampleRate: context.sampleRate, bitrate });
  if (!(await initialized)) return undefined;
  clearTimeout(timer);
  try {
    source.connect(node);
    node.connect(context.destination);
  } catch {
    cancel();
    return undefined;
  }
  return {
    start() { if (!failed) node.port.postMessage("start"); },
    pause() { if (!failed) node.port.postMessage("pause"); },
    cancel,
    finish() {
      if (!failed && !finishing) {
        finishing = true;
        timer = setTimeout(cancel, 4000);
        node.port.postMessage("flush");
      }
      return result;
    },
  };
}
