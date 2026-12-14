export const masterDefaults = { gain: 6, bass: 2, presence: 1.5, threshold: -20, ratio: 2, attack: 15, release: 150 };
export type MasterSettings = typeof masterDefaults;
export const masterControls = [
  ["gain", "Ganho", -12, 12, 0.5, "dB"],
  ["bass", "Graves", -6, 6, 0.5, "dB"],
  ["presence", "Presença", -6, 6, 0.5, "dB"],
  ["threshold", "Threshold", -40, -6, 1, "dB"],
  ["ratio", "Ratio", 1, 4, 0.1, ":1"],
  ["attack", "Attack", 1, 100, 1, "ms"],
  ["release", "Release", 30, 500, 10, "ms"],
] as const;
export function sanitizeMaster(value: unknown): MasterSettings {
  const result = { ...masterDefaults };
  if (!value || typeof value !== "object") return result;
  for (const [key, , min, max] of masterControls) {
    const n = (value as Record<string, unknown>)[key];
    if (typeof n === "number" && Number.isFinite(n)) result[key] = Math.min(max, Math.max(min, n));
  }
  return result;
}
