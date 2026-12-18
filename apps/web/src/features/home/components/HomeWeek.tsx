import type { ReactNode } from "react"

export function homeWeek(now: Date) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" })
  const parts = format.formatToParts(now)
  const part = (name: string) => Number(parts.find(p => p.type === name)?.value)
  const today = Date.UTC(part("year"), part("month") - 1, part("day"), 12)
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today - (6 - index) * 86400000)
    return { date, key: date.toISOString().slice(0, 10) }
  })
}

export function HomeWeek({ days, selected, onSelect, hasMemory, action }: {
  days: ReturnType<typeof homeWeek>
  selected: string
  onSelect?: (key: string) => void
  hasMemory?: (key: string) => boolean
  action?: ReactNode
}) {
  return <section aria-label="Calendário da semana" className="space-y-3">
    <div className="flex items-center justify-between">
      <h2 className="jardim-editorial text-xl">Seus dias</h2>{action}
    </div>
    <div className="grid grid-cols-7 gap-1.5">
      {days.map(({ date, key }) => <button key={key} type="button"
        disabled={!onSelect} aria-pressed={selected === key}
        aria-label={date.toLocaleDateString("pt-BR", { timeZone: "UTC" })}
        onClick={() => onSelect?.(key)} className="jardim-day">
        <span className="text-[10px] uppercase">{date.toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", "")}</span>
        <span className="text-lg font-semibold">{date.getUTCDate()}</span>
        <span className="size-1 rounded-full bg-current" style={{ opacity: hasMemory?.(key) ? 1 : 0 }} />
      </button>)}
    </div>
  </section>
}
