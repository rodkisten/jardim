import { useNavigate, useSearch } from '@tanstack/react-router';
import { localDay, sources, type Period, type Source } from '../../../utils/timeline';
import { selectTimelineContext } from '../../../utils/timeline-context';
import { useMemories } from '../../../hooks/useMemories';
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const periods = [
  ['all', 'Tudo'],
  ['day', 'Hoje'],
  ['week', 'Semana'],
  ['month', 'Mês'],
  ['year', 'Ano'],
  ['anniversary', 'Neste dia'],
] as const;
export function useTimelineContext() {
  const state = useMemories();
  const search = useSearch({ from: '/timeline' });
  const navigate = useNavigate({ from: '/timeline' });
  const period: Period = periods.find(([key]) => key === search.period)?.[0] ?? 'all';
  const source = Object.keys(sources).includes(search.source ?? '')
    ? (search.source as Source)
    : 'all';
  const query = search.q ?? '';
  const media = search.media ?? 'all';
  const mode: 'editorial' | 'compact' | 'album' =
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
  const reset = () => void navigate({ search: { density: search.density } });
  return {
    state,
    search,
    period,
    source,
    query,
    media,
    mode,
    update,
    today,
    anchor,
    counts,
    memories,
    months,
    activeFilters,
    reset,
  };
}
