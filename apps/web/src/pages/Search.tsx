import { MemoryConstellation } from '../components/MemoryConstellation';
import { matchesHashtag } from '../utils/hashtags';
import { SemanticSearch } from '../components/SemanticSearch';
import { useModules } from '../hooks/useModules';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { Input } from '@rodkisten/girassol/react';
import { localDay, selectMemories } from '../utils/timeline';
import { useMemories } from '../hooks/useMemories';
import { MemoryList } from '../features/timeline/components/MemoryList';
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function SearchMemories() {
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
  const memories = matching.filter(memory => !tag || matchesHashtag(memory, tag));
  return (
    <div className="space-y-4">
      <h1 className="jardim-editorial text-2xl">Buscar</h1>
      {tag && <button type="button" className="min-h-11 rounded-lg border border-border px-3 text-primary" onClick={() => void navigate({search: old => ({...old, tag: undefined})})}>#{tag} ×</button>}
      <div className="relative">
        <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
        <Input
          className="pl-9"
          aria-label="Buscar memórias"
          placeholder="Título, texto ou tag"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="flex gap-2" aria-label="Visualização">
        <button type="button" aria-pressed={!view} className="min-h-11 rounded-lg border border-border px-3 text-sm aria-pressed:bg-muted" onClick={()=>void navigate({search:old=>({...old,view:undefined})})}>Lista</button>
        <button type="button" aria-pressed={view==='constellation'} className="min-h-11 rounded-lg border border-border px-3 text-sm aria-pressed:bg-muted" onClick={()=>void navigate({search:old=>({...old,view:'constellation'})})}>Constelação</button>
      </div>
      {view==='constellation' && <MemoryConstellation memories={matching} tag={tag} onSelect={next=>void navigate({search:old=>({...old,tag:old.tag===next?undefined:next})})}/>}
      {preferences.oracle && !tag && !view && (
        <SemanticSearch
          items={state.memories.map((m) => ({ id: m.id, title: m.title, body: m.body }))}
        />
      )}
      <MemoryList {...state} memories={memories} />
    </div>
  );
}
