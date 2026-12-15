/** BS.1770 K-weighted integrated loudness for mono PCM at 48 kHz. */
export function integratedLoudness(pcm: Float32Array): number {
  const block = 19200,
    hop = 4800
  if (pcm.length < block) return -Infinity
  const ring = new Float64Array(block)
  const energies: number[] = []
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0,
    z1 = 0,
    z2 = 0,
    w1 = 0,
    w2 = 0,
    sum = 0
  for (let i = 0; i < pcm.length; i++) {
    const x = pcm[i]!
    if (!Number.isFinite(x)) return -Infinity
    const y =
      1.53512485958697 * x -
      2.69169618940638 * x1 +
      1.19839281085285 * x2 +
      1.69065929318241 * y1 -
      0.73248077421585 * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    const w = y - 2 * z1 + z2 + 1.99004745483398 * w1 - 0.99007225036621 * w2
    z2 = z1
    z1 = y
    w2 = w1
    w1 = w
    const j = i % block
    sum += w * w - ring[j]!
    ring[j] = w * w
    if (i + 1 >= block && (i + 1 - block) % hop === 0)
      energies.push(Math.max(0, sum / block))
  }
  const loudness = (energy: number) => -0.691 + 10 * Math.log10(energy)
  const absolute = energies.filter((e) => loudness(e) >= -70)
  if (!absolute.length) return -Infinity
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b, 0) / values.length
  const relative = loudness(mean(absolute)) - 10
  const gated = absolute.filter((e) => loudness(e) >= relative)
  return gated.length ? loudness(mean(gated)) : -Infinity
}

/** Four-phase windowed-sinc interpolation. Estimated true peak, not a certified meter. */
export function estimatedPeak(pcm: Float32Array) {
  let peak = 0
  const radius = 12
  const phases = Array.from({ length: 3 }, (_, p) =>
    Array.from({ length: radius * 2 }, (_, j) => {
      const x = j - radius + 1 - (p + 1) / 4
      return (
        (Math.sin(Math.PI * x) / (Math.PI * x)) *
        (0.5 + 0.5 * Math.cos((Math.PI * x) / radius))
      )
    }),
  )
  for (let i = 0; i < pcm.length; i++) {
    peak = Math.max(peak, Math.abs(pcm[i]!))
    for (const weights of phases) {
      let value = 0
      for (let j = 0; j < weights.length; j++)
        value += (pcm[i + j - radius + 1] ?? 0) * weights[j]!
      peak = Math.max(peak, Math.abs(value))
    }
  }
  return peak
}

/** Offline lookahead limiter with a monotonic peak deque and smooth release. */
export function limitVoicePeaks(pcm: Float32Array, ceiling = 10 ** (-2 / 20)) {
  const lookahead = 240,
    release = Math.exp(-1 / 5760)
  const deque = new Int32Array(lookahead + 2)
  let head = 0,
    tail = 0,
    gain = 1,
    minGain = 1
  const capacity = deque.length
  for (let i = 0, j = 0; i < pcm.length; i++) {
    while (head !== tail && deque[head]! < i) head = (head + 1) % capacity
    while (j < pcm.length && j <= i + lookahead) {
      while (head !== tail) {
        const last = (tail + capacity - 1) % capacity
        if (Math.abs(pcm[deque[last]!]!) > Math.abs(pcm[j]!)) break
        tail = last
      }
      deque[tail] = j++
      tail = (tail + 1) % capacity
    }
    const peak = head === tail ? 0 : Math.abs(pcm[deque[head]!]!)
    const target = peak > ceiling ? ceiling / peak : 1
    gain = Math.min(target, 1 - (1 - gain) * release)
    minGain = Math.min(minGain, gain)
    pcm[i] = pcm[i]! * gain
  }
  return -20 * Math.log10(minGain)
}

/** Loudness gain, lookahead dynamics and final interpolated peak guard. */
export function normalizeVoiceLoudness(pcm: Float32Array, target = -16) {
  const before = integratedLoudness(pcm)
  const peak = estimatedPeak(pcm)
  if (!Number.isFinite(before) || !Number.isFinite(peak) || peak === 0)
    return { before, after: before, gainDb: 0 }
  const gainDb = Math.min(24, target - before)
  const gain = 10 ** (gainDb / 20)
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * gain
  const reductionDb = limitVoicePeaks(pcm)
  const finalPeak = estimatedPeak(pcm)
  const guard = Math.min(1, 10 ** (-1.5 / 20) / Math.max(1e-12, finalPeak))
  for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * guard
  return {
    before,
    after: integratedLoudness(pcm),
    gainDb: gainDb + 20 * Math.log10(guard),
    reductionDb,
    estimatedDbtp: 20 * Math.log10(finalPeak * guard),
  }
}
