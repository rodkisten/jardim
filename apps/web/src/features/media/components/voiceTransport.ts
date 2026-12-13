// Keep the producer bounded; overflow is explicit so callers can retain the original recording.
export class VoiceTransport {
  private outstanding = 0;
  private stopped = false;

  constructor(
    private readonly worker: Worker,
    private readonly maxOutstanding = 8,
  ) {}

  push(pcm: Float32Array<ArrayBuffer>) {
    if (this.stopped) throw new Error("PCM transport stopped");
    if (this.outstanding >= this.maxOutstanding) {
      this.cancel();
      throw new Error("PCM transport overflow");
    }
    if (pcm.byteOffset !== 0 || pcm.byteLength !== pcm.buffer.byteLength) {
      throw new Error("Expected an exclusively owned PCM buffer");
    }
    this.worker.postMessage({ type: "pcm", buffer: pcm.buffer }, [pcm.buffer]);
    this.outstanding++;
  }

  acknowledge() {
    if (this.outstanding > 0) this.outstanding--;
  }

  finish() {
    if (this.stopped) return;
    this.stopped = true;
    this.worker.postMessage({ type: "flush" });
  }

  cancel() {
    this.stopped = true;
    this.worker.terminate();
  }
}
