import type { RefObject } from 'react';
import { X } from 'lucide-react';
import { sources } from '../../../utils/timeline';
import { periods, type useTimelineContext } from '../hooks/useTimelineContext';
type Props = Pick<ReturnType<typeof useTimelineContext>, 'period' | 'source' | 'media' | 'anchor' | 'today' | 'search' | 'update' | 'reset'> & { filters: RefObject<HTMLDialogElement | null> };
export function TimelineFilters({ filters, period, source, media, anchor, today, search, update, reset }: Props) {
  return (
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
          onClick={() => reset()}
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
  );
}
