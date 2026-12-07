import { matchesHashtag } from '../../../utils/hashtags';
import { useModules } from '../../../hooks/useModules';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { localDay, selectMemories } from '../../../utils/timeline';
import { useMemories } from '../../../hooks/useMemories';
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function useSearchPage() {
  const preferences = useModules();
  const state = useMemories();
  const { q: query = '', tag, view } = useSearch({ from: '/search' });
  const navigate = useNavigate({ from: '/search' });
  const setQuery = (q: string) =>
    void navigate({ search: (old) => ({ ...old, q: q || undefined }), replace: true });
  const matching = selectMemories(state.memories, {
    period: 'all',
    source: 'all',
    anchor: localDay(new Date(), zone),
    query,
    timeZone: zone,
  });
  const memories = matching.filter((memory) => !tag || matchesHashtag(memory, tag));
  return { preferences, state, query, tag, view, navigate, setQuery, matching, memories };
}
