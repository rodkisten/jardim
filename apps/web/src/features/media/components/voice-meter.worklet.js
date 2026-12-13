// Aggregate PCM on the audio rendering thread; never forward microphone samples.
class VoiceMeter extends AudioWorkletProcessor {
  sum = 0;
  count = 0;

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const value of channel) {
      this.sum += value * value;
      this.count++;
    }
    if (this.count >= sampleRate * 0.08) {
      this.port.postMessage(Math.min(1, Math.sqrt(this.sum / this.count) * 5));
      this.sum = 0;
      this.count = 0;
    }
    return true;
  }
}

registerProcessor("jardim-voice-meter", VoiceMeter);
