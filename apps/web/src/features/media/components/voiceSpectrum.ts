/** Welch-style averaged spectrum, bounded to 256 evenly spaced windows. */
export function voiceSpectrum(pcm: Float32Array) {
  const n = 2048,
    re = new Float64Array(n),
    im = new Float64Array(n)
  const edges = [0, 100, 300, 1000, 3400, 8000, 24001]
  const energy = new Float64Array(edges.length - 1)
  const windows = Math.min(256, Math.max(1, Math.floor(pcm.length / n)))
  for (let frame = 0; frame < windows; frame++) {
    const offset = Math.floor(
      (frame * Math.max(0, pcm.length - n)) / Math.max(1, windows - 1),
    )
    for (let i = 0, j = 0; i < n; i++) {
      re[j] =
        (pcm[offset + i] ?? 0) *
        (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)))
      im[j] = 0
      let bit = n >> 1
      while (bit && j & bit) {
        j ^= bit
        bit >>= 1
      }
      j ^= bit
    }
    for (let size = 2; size <= n; size *= 2) {
      for (let k = 0; k < size / 2; k++) {
        const angle = (-2 * Math.PI * k) / size,
          c = Math.cos(angle),
          s = Math.sin(angle)
        for (let i = k; i < n; i += size) {
          const j = i + size / 2,
            r = re[j]! * c - im[j]! * s,
            t = re[j]! * s + im[j]! * c
          re[j] = re[i]! - r
          im[j] = im[i]! - t
          re[i] = re[i]! + r
          im[i] = im[i]! + t
        }
      }
    }
    for (let i = 0; i <= n / 2; i++) {
      const hz = (i * 48000) / n
      const band = edges.findIndex((edge, j) => j > 0 && hz < edge) - 1
      if (band >= 0)
        energy[band] =
          energy[band]! +
          (re[i]! ** 2 + im[i]! ** 2) * (i === 0 || i === n / 2 ? 1 : 2)
    }
  }
  const total = energy.reduce((a, b) => a + b, 0)
  return Array.from(energy, (e) => (total > 0 ? (100 * e) / total : 0))
}
