// Mono, allocation-free render loop. Peak protection is sample-peak, not true-peak.
class VoiceDynamics extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const config = options.processorOptions || {};
    this.target = 10 ** ((config.target ?? -20) / 20);
    this.maxGain = 10 ** ((config.maxGain ?? 12) / 20);
    this.enabled = config.enabled !== false;
    this.rms = 0;
    this.gain = 1;
    this.limit = 1;
    this.ceiling = 10 ** (-1.5 / 20);
    this.delay = new Float32Array(Math.max(1, Math.round(sampleRate * 0.005)));
    this.cursor = 0;
    this.energyAlpha = 1 - Math.exp(-1 / (sampleRate * 0.12));
    this.fast = 1 - Math.exp(-1 / (sampleRate * 0.015));
    this.slow = 1 - Math.exp(-1 / (sampleRate * 0.8));
    this.release = 1 - Math.exp(-1 / (sampleRate * 0.12));
    this.hold = 0;
    this.reportFrames = 0;
    this.inputPeak = 0;
    this.outputPeak = 0;
    this.clipped = 0;
  }
  process(inputs, outputs) {
    const input = inputs[0]?.[0];
    const output = outputs[0]?.[0];
    if (!output) return true;
    for (let i = 0; i < output.length; i++) {
      const raw = input?.[i] ?? 0;
      const x = Number.isFinite(raw) ? raw : 0;
      this.rms += this.energyAlpha * (x * x - this.rms);
      const rms = Math.sqrt(Math.max(0, this.rms));
      // Never increase gain during near-silence; return gently toward unity.
      const wanted = this.enabled && rms > 0.012 ? Math.max(0.25, Math.min(this.maxGain, this.target / rms)) : 1;
      this.gain += (wanted - this.gain) * (wanted < this.gain ? this.fast : this.slow);
      this.inputPeak = Math.max(this.inputPeak, Math.abs(x));
      if (Math.abs(x) >= 0.999) this.clipped++;
      const amplified = x * this.gain;
      const peak = Math.abs(amplified);
      const needed = peak > this.ceiling ? this.ceiling / peak : 1;
      if (needed < this.limit) {
        this.limit = needed;
        this.hold = this.delay.length;
      } else if (this.hold > 0) {
        this.hold--;
      } else {
        this.limit += (needed - this.limit) * this.release;
      }
      const delayed = this.delay[this.cursor];
      this.delay[this.cursor] = amplified;
      this.cursor = (this.cursor + 1) % this.delay.length;
      output[i] = Math.max(-this.ceiling, Math.min(this.ceiling, delayed * this.limit));
      this.outputPeak = Math.max(this.outputPeak, Math.abs(output[i]));
    }
    this.reportFrames += output.length;
    if (this.reportFrames >= sampleRate / 5) {
      this.port?.postMessage({ inputPeak: this.inputPeak, outputPeak: this.outputPeak, rms: Math.sqrt(this.rms), gainDb: 20 * Math.log10(this.gain), reductionDb: -20 * Math.log10(this.limit), clipped: this.clipped });
      this.reportFrames = 0;
      this.inputPeak = 0;
      this.outputPeak = 0;
      this.clipped = 0;
    }
    return true;
  }
}
registerProcessor("jardim-voice-dynamics", VoiceDynamics);
