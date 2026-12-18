import type { CSSProperties } from "react"
const accents: Record<string, string> = {
  astro: "#a78bfa",
  herbarium: "#86b79a",
  faith: "#d6b18d",
  liturgy: "#d6b18d",
  culture: "#7aaee8",
  memory: "#e5c66e",
  interior: "#d69ab8",
  mood: "#d69ab8",
  trends: "#b6a0df",
  calendar: "#8ca9bf",
  monthly: "#e5c66e",
}
const noise =
  'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27120%27 height=%27120%27%3E%3Cfilter id=%27n%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%27.85%27 numOctaves=%273%27 stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27 opacity=%27.045%27/%3E%3C/svg%3E")'
export const homeAmbientClass =
  "relative isolate min-w-0 rounded-2xl border border-border bg-card p-3 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:[background-image:var(--home-ambient)]"
export function homeAmbientStyle(tone: string): CSSProperties {
  const accent = accents[tone] ?? "var(--primary)"
  return {
    "--home-accent": accent,
    "--home-ambient":
      noise +
      ", radial-gradient(ellipse at 100% 0%, color-mix(in oklab, " +
      accent +
      " 15%, transparent), transparent 68%)",
  } as CSSProperties
}
