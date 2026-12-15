export const masterDefaults = {
  gain: 12,
  bass: -3,
  presence: 3,
  highpass: 100,
  threshold: -24,
  ratio: 3,
  attack: 5,
  release: 180,
  agcTarget: -20,
  agcMax: 24,
}
export type MasterSettings = typeof masterDefaults
export const masterControls = [
  ["gain", "Ganho", -12, 18, 0.5, "dB"],
  ["bass", "Graves", -12, 6, 0.5, "dB"],
  ["highpass", "High-pass", 60, 160, 5, "Hz"],
  ["presence", "Presença", -6, 6, 0.5, "dB"],
  ["threshold", "Threshold", -40, -6, 1, "dB"],
  ["ratio", "Ratio", 1, 8, 0.1, ":1"],
  ["attack", "Attack", 1, 100, 1, "ms"],
  ["release", "Release", 30, 500, 10, "ms"],
  ["agcTarget", "AGC alvo", -30, -12, 1, "dBFS"],
  ["agcMax", "AGC máximo", 0, 30, 1, "dB"],
] as const
export function sanitizeMaster(value: unknown): MasterSettings {
  const result = { ...masterDefaults }
  if (!value || typeof value !== "object") return result
  for (const [key, , min, max] of masterControls) {
    const n = (value as Record<string, unknown>)[key]
    if (typeof n === "number" && Number.isFinite(n))
      result[key] = Math.min(max, Math.max(min, n))
  }
  return result
}
