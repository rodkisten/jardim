import { GardenPageHeader } from "@rodkisten/girassol/react"
import { useMountTiming } from "../../../app/observability/useMountTiming"
import { periods, useTimelineContext } from "../hooks/useTimelineContext"
import { TimelineFilters } from "../components/TimelineFilters"
import "../timeline-motion.css"
import { TimelineDensity } from "../components/TimelineDensity"
import { useRef } from "react"
import { TimelineRuler } from "../components/TimelineRuler"
import { TimelineCalendar } from "../components/TimelineCalendar"
import { Search, SlidersHorizontal } from "lucide-react"
import { MemoryList } from "../components/MemoryList"
export function Timeline() {
  const timelineRoot = useRef<HTMLDivElement>(null)
  const filters = useRef<HTMLDialogElement>(null)
  const context = useTimelineContext()
  const {
    state,
    activities,
    search,
    period,
    query,
    mode,
    update,
    today,
    anchor,
    counts,
    memories,
    months,
    activeFilters,
  } = context
  useMountTiming("timeline.render", !state.loading)
  return (
    <div
      ref={timelineRoot}
      className="jardim-timeline mx-auto max-w-3xl space-y-2"
    >
      <GardenPageHeader
        title="Linha do tempo"
        category="Tempo e memórias"
        description="Os pequenos e grandes momentos da sua história."
      />
      <TimelineCalendar
        anchor={anchor}
        today={today}
        counts={counts}
        onSelect={(date) => update({ date, period: "day" })}
        onMove={(date) =>
          update({ date, period: period === "all" ? "week" : period })
        }
        onToday={() => update({ date: undefined, period: "day" })}
      />
      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-2">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Buscar memórias"
            placeholder="Buscar memórias"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
            value={query}
            onChange={(event) =>
              update({ q: event.target.value || undefined }, true)
            }
          />
        </label>
        <button
          type="button"
          aria-label="Filtros e ordenação"
          onClick={() => filters.current?.showModal()}
          className="relative grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-card"
        >
          <SlidersHorizontal className="size-4" />
          {(activeFilters > 0 || period !== "all") && (
            <span className="absolute right-1 top-1 size-2 rounded-full bg-primary" />
          )}
        </button>
      </div>
      <TimelineFilters {...context} filters={filters} />
      <TimelineDensity
        mode={mode}
        onChange={(id) =>
          update({ density: id === "editorial" ? undefined : id })
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {state.loading
            ? "Carregando…"
            : memories.length +
              (memories.length === 1 ? " memória" : " memórias")}
        </p>
        <button
          type="button"
          className="text-xs text-muted-foreground"
          onClick={() => filters.current?.showModal()}
        >
          {periods.find(([key]) => key === period)?.[1]}
        </button>
      </div>
      <TimelineRuler
        root={timelineRoot}
        months={months}
        onJump={(month) => update({ date: month + "-01", period: "month" })}
      />
      <MemoryList
        context={{ ...search, date: anchor }}
        {...state}
        memories={memories}
        activities={
          new Map(activities.items.map((item) => ["activity:" + item.id, item]))
        }
        compact={mode === "compact"}
        mode={mode}
      />
      {(activities.google.isError || activities.youtube.isError) && (
        <p role="alert" className="text-sm text-muted-foreground">
          Não foi possível carregar todas as atividades.
        </p>
      )}
      {(activities.google.hasNextPage || activities.youtube.hasNextPage) && (
        <button
          type="button"
          disabled={
            activities.google.isFetchingNextPage ||
            activities.youtube.isFetchingNextPage
          }
          className="w-full rounded-lg border border-border p-3 text-sm"
          onClick={() => {
            if (activities.google.hasNextPage)
              void activities.google.fetchNextPage()
            if (activities.youtube.hasNextPage)
              void activities.youtube.fetchNextPage()
          }}
        >
          Carregar mais atividades
        </button>
      )}
    </div>
  )
}
