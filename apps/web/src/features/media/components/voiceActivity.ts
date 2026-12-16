/** Energy-based activity proxy, not a speech classifier or calibrated SNR meter. */
export function voiceActivity(pcm: Float32Array) {
  const levels: number[] = []
  for (let offset = 0; offset + 960 <= pcm.length; offset += 960) {
    let sum = 0
    for (let i = offset; i < offset + 960; i++) sum += pcm[i]! ** 2
    levels.push(10 * Math.log10(Math.max(1e-12, sum / 960)))
  }
  if (!levels.length)
    return { floorDb: null, contrastDb: null, activePercent: 0 }
  const sorted = [...levels].sort((a, b) => a - b)
  const floor = sorted[Math.floor((sorted.length - 1) * 0.1)]!
  const upper = sorted[Math.floor((sorted.length - 1) * 0.9)]!
  const contrast = upper - floor
  return {
    floorDb: floor,
    contrastDb: contrast,
    activePercent:
      (100 * levels.filter((x) => x > Math.max(-65, floor + 10)).length) /
      levels.length,
  }
}
