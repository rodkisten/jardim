import { useNavigate, useSearch } from '@tanstack/react-router';
import { localDay, type Period } from '../../../utils/timeline';
import { parseTimelineSources, selectTimelineContext } from '../../../utils/timeline-context';
import { useMemories } from '../../../hooks/useMemories';
import { useTimelineActivities } from './useTimelineActivities';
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
  const source = parseTimelineSources(search.source).join(',') || 'all';
  const activities = useTimelineActivities(source);
  const activityRows = activities.items.map((item) => ({
    id: 'activity:' + item.id,
    title: item.detail,
    body: item.detail + '\n' + item.url,
    createdAt: item.observedAt,
    tags: [item.source === 'youtube_history' ? 'youtube' : 'google'],
  }));
  const combined = [...state.memories, ...activityRows];
  const query = search.q ?? '';
  const media = search.media ?? 'all';
  const mode: 'editorial' | 'compact' | 'album' =
    search.density === 'compact' ? 'compact' : search.density === 'album' ? 'album' : 'editorial';
  const update = (patch: Partial<typeof search>, replace = false) =>
    void navigate({ search: (old) => ({ ...old, ...patch }), replace });
  const today = localDay(new Date(), zone);
  const anchor = search.date ?? today;
  const counts = new Map<string, number>();
  for (const memory of combined) {
    const day = localDay(memory.createdAt, zone);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const memories = selectTimelineContext(combined, search, zone);
  const months = [
    ...new Set(memories.map((memory) => localDay(memory.createdAt, zone).slice(0, 7))),
  ];
  const activeFilters =
    Number(source !== 'all') + Number(media !== 'all') + Number(search.sort === 'oldest');
  const reset = () => void navigate({ search: { density: search.density } });
  return {
    state,
    activities,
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
