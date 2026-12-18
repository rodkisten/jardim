export const readings = {
  alexandria: {
    title: "Alexandria experimental",
    body: "Conteúdo sintético renderizado no servidor.",
  },
  jardim: {
    title: "Jardim experimental",
    body: "Uma segunda leitura sintética, sem acesso a dados privados.",
  },
} as const
export type ReadingId = keyof typeof readings
export function parseReading(value: string | null): ReadingId | null {
  if (value === null || value === "alexandria") return "alexandria"
  return value === "jardim" ? "jardim" : null
}
