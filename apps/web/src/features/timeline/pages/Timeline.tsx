import '../../../pages/timeline-motion.css';
import { TimelineDensity } from '../components/TimelineDensity';
import { useRef } from 'react';
import { TimelineRuler } from '../../../components/TimelineRuler';
import { TimelineCalendar } from '../../../components/TimelineCalendar';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { localDay, sources, type Period, type Source } from '../../../utils/timeline';
import { selectTimelineContext } from '../../../utils/timeline-context';
import { useMemories } from '../../../hooks/useMemories';
import { MemoryList } from '../../../components/MemoryList';
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const periods = [
  ['all', 'Tudo'],
  ['day', 'Hoje'],
  ['week', 'Semana'],
  ['month', 'Mês'],
  ['year', 'Ano'],
  ['anniversary', 'Neste dia'],
] as const;
export function Timeline() {
  const state = useMemories();
  const timelineRoot = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDialogElement>(null);
  const search = useSearch({ from: '/timeline' });
  const navigate = useNavigate({ from: '/timeline' });
  const period: Period = periods.find(([key]) => key === search.period)?.[0] ?? 'all';
  const source = Object.keys(sources).includes(search.source ?? '')
    ? (search.source as Source)
    : 'all';
  const query = search.q ?? '';
  const media = search.media ?? 'all';
  const mode =
    search.density === 'compact' ? 'compact' : search.density === 'album' ? 'album' : 'editorial';
  const update = (patch: Partial<typeof search>, replace = false) =>
    void navigate({ search: (old) => ({ ...old, ...patch }), replace });
  const today = localDay(new Date(), zone);
  const anchor = search.date ?? today;
  const counts = new Map<string, number>();
  for (const memory of state.memories) {
    const day = localDay(memory.createdAt, zone);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const memories = selectTimelineContext(state.memories, search, zone);
  const months = [
    ...new Set(memories.map((memory) => localDay(memory.createdAt, zone).slice(0, 7))),
  ];
  const activeFilters =
    Number(source !== 'all') + Number(media !== 'all') + Number(search.sort === 'oldest');
  return (
    <div ref={timelineRoot} className="jardim-timeline mx-auto max-w-3xl space-y-2">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="jardim-editorial text-3xl">Linha do tempo</h1>
        </div>
      </header>
      <TimelineCalendar
        anchor={anchor}
        today={today}
        counts={counts}
        onSelect={(date) => update({ date, period: 'day' })}
        onMove={(date) => update({ date, period: period === 'all' ? 'week' : period })}
        onToday={() => update({ date: undefined, period: 'day' })}
      />
      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-2">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Buscar memórias"
            placeholder="Buscar memórias"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
            value={query}
            onChange={(event) => update({ q: event.target.value || undefined }, true)}
          />
        </label>
        <button
          type="button"
          aria-label="Filtros e ordenação"
          onClick={() => filters.current?.showModal()}
          className="relative grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-card"
        >
          <SlidersHorizontal className="size-4" />
          {(activeFilters > 0 || period !== 'all') && (
            <span className="absolute right-1 top-1 size-2 rounded-full bg-primary" />
          )}
        </button>
      </div>
      <dialog
        ref={filters}
        aria-label="Filtros e ordenação"
        className="timeline-sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[80dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-border bg-card p-4 text-foreground backdrop:bg-black/50 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="jardim-editorial text-xl">Filtros</h2>
          <button
            type="button"
            aria-label="Fechar filtros"
            onClick={() => filters.current?.close()}
            className="p-2"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 py-3">
          <label className="text-xs text-muted-foreground">
            Período
            <select
              className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-base text-foreground"
              value={period}
              onChange={(event) =>
                update({ period: event.target.value === 'all' ? undefined : event.target.value })
              }
            >
              {periods.map(([value, label]) => (
                <option key={value} value={value}>
                  {value === 'day' && anchor !== today ? 'Dia selecionado' : label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            Origem
            <select
              className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-base text-foreground"
              value={source}
              onChange={(event) => update({ source: event.target.value })}
            >
              <option value="all">Todas</option>
              {Object.entries(sources).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            Conteúdo
            <select
              className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-base text-foreground"
              value={media}
              onChange={(event) => update({ media: event.target.value })}
            >
              <option value="all">Tudo</option>
              <option value="attachments">Com anexos</option>
              <option value="links">Com links</option>
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            Ordenação
            <select
              className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-base text-foreground"
              value={search.sort ?? 'newest'}
              onChange={(event) => update({ sort: event.target.value })}
            >
              <option value="newest">Mais recentes</option>
              <option value="oldest">Mais antigas</option>
            </select>
          </label>
        </div>
        <button
          type="button"
          className="mb-2 w-full p-2 text-sm text-muted-foreground"
          onClick={() => void navigate({ search: { density: search.density } })}
        >
          Limpar filtros
        </button>
        <button
          type="button"
          onClick={() => filters.current?.close()}
          className="w-full rounded-lg bg-primary p-3 text-sm font-medium text-primary-foreground"
        >
          Ver memórias
        </button>
      </dialog>
      <TimelineDensity mode={mode} onChange={(id) => update({ density: id === 'editorial' ? undefined : id })} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {state.loading
            ? 'Carregando…'
            : memories.length + (memories.length === 1 ? ' memória' : ' memórias')}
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
        onJump={(month) => update({ date: month + '-01', period: 'month' })}
      />
      <MemoryList context={{ ...search, date: anchor }} {...state} memories={memories} compact={mode === 'compact'} mode={mode} />
    </div>
  );
}
