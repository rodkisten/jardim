// Worker-side encoder core. Encoded packets require a container muxer before playback.
export class VoiceEncoder {
  private encoder: AudioEncoder;
  private frames = 0;
  private failed = false;

  constructor(
    private readonly config: AudioEncoderConfig,
    output: EncodedAudioChunkOutputCallback,
    onError: (error: DOMException) => void,
  ) {
    this.encoder = new AudioEncoder({
      output,
      error: (error) => {
        this.failed = true;
        onError(error);
      },
    });
    try {
      this.encoder.configure(config);
    } catch (error) {
      this.encoder.close();
      throw error;
    }
  }

  async push(pcm: Float32Array<ArrayBuffer>) {
    if (this.failed || this.encoder.state !== "configured") {
      throw new Error("Voice encoder unavailable");
    }
    if (this.config.numberOfChannels !== 1 || !pcm.length) {
      throw new Error("Expected nonempty mono PCM");
    }
    // Bound the native queue without silently dropping recorded samples.
    if (this.encoder.encodeQueueSize >= 16) await this.encoder.flush();
    const data = new AudioData({
      format: "f32",
      sampleRate: this.config.sampleRate,
      numberOfFrames: pcm.length,
      numberOfChannels: 1,
      timestamp: Math.round((this.frames * 1000000) / this.config.sampleRate),
      data: pcm,
    });
    try {
      this.encoder.encode(data);
      this.frames += pcm.length;
    } finally {
      data.close();
    }
  }

  async finish() {
    try {
      await this.encoder.flush();
    } finally {
      this.close();
    }
  }

  close() {
    if (this.encoder.state !== "closed") this.encoder.close();
  }
}
