import { useState } from 'react';
import { CalendarDays, SlidersHorizontal } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { localDay, selectMemories, sources, type Period, type Source } from '../utils/timeline';
import { useMemories } from '../hooks/useMemories';
import { MemoryList } from '../components/MemoryList';
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function Timeline() {
  const state = useMemories(),
    [period, setPeriod] = useState<Period>('all'),
    [source, setSource] = useState<Source | 'all'>('all');
  const periods = [
    ['all', 'Tudo'],
    ['day', 'Hoje'],
    ['week', 'Semana'],
    ['month', 'Mês'],
    ['anniversary', 'Neste dia'],
  ] as const;
  const memories = selectMemories(state.memories, {
    period,
    source,
    anchor: localDay(new Date(), zone),
    query: '',
    timeZone: zone,
  });
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex items-end justify-between gap-3"><div><p className="jardim-eyebrow text-muted-foreground">Memórias que criam raízes</p><h1 className="jardim-editorial text-4xl">Timeline</h1></div><CalendarDays className="size-7 text-primary" /></header>
      <div className="flex flex-wrap gap-2" aria-label="Período">
        {periods.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={period === value}
            onClick={() => setPeriod(value)}
            className="jardim-filter"
          >
            {label}
          </button>
        ))}
      </div>
      <label className="block rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-2"><SlidersHorizontal className="size-4" /> Origem</span>
        <select
          className="mt-1 block w-full rounded-md border border-border bg-card p-2 text-foreground"
          value={source}
          onChange={(event) => setSource(event.target.value as Source | 'all')}
        >
          <option value="all">Todas</option>
          {Object.entries(sources).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">{state.loading ? "Carregando…" : `${memories.length} ${memories.length === 1 ? "memória" : "memórias"}`}</p><Link to="/diary" className="text-sm font-medium text-primary">Nova memória</Link></div>
      <MemoryList {...state} memories={memories} />
    </div>
  );
}
