// Transfer owned mono PCM batches without monitoring the microphone.
class VoicePcm extends AudioWorkletProcessor {
  buffer = new Float32Array(Math.round(sampleRate / 10));
  offset = 0;
  active = false;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      if (data === "start") this.active = true;
      if (data === "pause" || data === "flush") {
        this.active = false;
        this.emit();
        this.port.postMessage({ type: "drained", reason: data });
      }
    };
  }

  emit() {
    if (!this.offset) return;
    const pcm = this.offset === this.buffer.length
      ? this.buffer
      : this.buffer.slice(0, this.offset);
    this.port.postMessage({ type: "pcm", buffer: pcm.buffer }, [pcm.buffer]);
    this.buffer = new Float32Array(Math.round(sampleRate / 10));
    this.offset = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!this.active || !channel) return true;
    for (const sample of channel) {
      this.buffer[this.offset++] = sample;
      if (this.offset === this.buffer.length) this.emit();
    }
    return true;
  }
}

registerProcessor("jardim-voice-pcm", VoicePcm);
