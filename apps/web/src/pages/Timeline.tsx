import { CalendarDays, Search, LayoutList, Rows3 } from 'lucide-react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { localDay, selectMemories, sources, type Period, type Source } from '../utils/timeline';
import { attachmentIds } from '../utils/attachments';
import { extractLinks } from '../utils/link-preview';
import { useMemories } from '../hooks/useMemories';
import { MemoryList } from '../components/MemoryList';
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
  const search = useSearch({ from: '/timeline' });
  const navigate = useNavigate({ from: '/timeline' });
  const period: Period = periods.find(([key]) => key === search.period)?.[0] ?? 'all';
  const source = Object.keys(sources).includes(search.source ?? '')
    ? (search.source as Source)
    : 'all';
  const query = search.q ?? '';
  const media = search.media ?? 'all';
  const compact = search.density === 'compact';
  const update = (patch: Partial<typeof search>, replace = false) =>
    void navigate({ search: (old) => ({ ...old, ...patch }), replace });
  const memories = selectMemories(state.memories, {
    period,
    source,
    anchor: localDay(new Date(), zone),
    query,
    timeZone: zone,
  }).filter((memory) => {
    if (media === 'attachments') return attachmentIds(memory.body).length > 0;
    if (media === 'links') return extractLinks(memory.body).length > 0;
    return true;
  });
  if (search.sort === 'oldest') memories.reverse();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="jardim-eyebrow text-muted-foreground">Memórias que criam raízes</p>
          <h1 className="jardim-editorial text-4xl">Timeline</h1>
        </div>
        <CalendarDays className="size-7 text-primary" />
      </header>
      <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          aria-label="Buscar memórias"
          placeholder="Buscar texto, título ou tag"
          className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none"
          value={query}
          onChange={(event) => update({ q: event.target.value || undefined }, true)}
        />
      </label>
      <div className="flex flex-wrap gap-2" aria-label="Período">
        {periods.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={period === value}
            onClick={() => update({ period: value === 'all' ? undefined : value })}
            className="jardim-filter"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card p-3">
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
        <div className="space-y-1 text-xs text-muted-foreground">
          Visualização
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Confortável"
              aria-pressed={!compact}
              className="jardim-filter"
              onClick={() => update({ density: undefined })}
            >
              <Rows3 className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Compacta"
              aria-pressed={compact}
              className="jardim-filter"
              onClick={() => update({ density: 'compact' })}
            >
              <LayoutList className="size-4" />
            </button>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {state.loading
            ? 'Carregando…'
            : memories.length + (memories.length === 1 ? ' memória' : ' memórias')}
        </p>
        <button
          type="button"
          className="text-xs text-muted-foreground"
          onClick={() => void navigate({ search: {} })}
        >
          Limpar filtros
        </button>
        <Link to="/diary" className="text-sm font-medium text-primary">
          Nova memória
        </Link>
      </div>
      <MemoryList {...state} memories={memories} compact={compact} />
    </div>
  );
}
