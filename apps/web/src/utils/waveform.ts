export function waveform(samples: Float32Array, bars = 48): number[] {
  return waveformChannels([samples], bars);
}

/** Peak envelope across every decoded channel, normalized over the entire recording. */
export function waveformChannels(
  channels: readonly Float32Array[],
  bars = 48,
): number[] {
  const count = Math.max(1, Math.min(128, Math.floor(bars) || 48));
  const samples = Math.max(0, ...channels.map((channel) => channel.length));
  if (!samples) return [];
  const peaks = Array.from({ length: count }, (_, i) => {
    let peak = 0;
    const start = Math.floor((i * samples) / count);
    const end = Math.max(start + 1, Math.floor(((i + 1) * samples) / count));
    for (const channel of channels) {
      for (let j = start; j < Math.min(end, channel.length); j++) {
        const value = channel[j];
        if (Number.isFinite(value)) peak = Math.max(peak, Math.abs(value));
      }
    }
    return peak;
  });
  const max = Math.max(...peaks, 0.001);
  return peaks.map((peak) => peak / max);
}

export function validWaveform(peaks: unknown): peaks is number[] {
  return (
    Array.isArray(peaks) &&
    peaks.length > 0 &&
    peaks.length <= 128 &&
    peaks.every(
      (peak) =>
        typeof peak === "number" &&
        Number.isFinite(peak) &&
        peak >= 0 &&
        peak <= 1,
    )
  );
}

export function mediaTime(seconds: number) {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
