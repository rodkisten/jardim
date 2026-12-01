import type { Memory } from '@rodkisten/jardim-contracts';
import { groupMemories } from '../utils/timeline';
import { MemoryCard } from './MemoryCard';
import { SurfaceLoading, SurfaceState } from './SurfaceState';
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function MemoryList({
  memories,
  loading,
  error,
  compact = false,
  mode,
}: {
  memories: Memory[];
  loading: boolean;
  error: string | null;
  compact?: boolean;
  mode?: 'editorial' | 'compact' | 'album';
}) {
  if (error) return <SurfaceState error title="Não foi possível abrir as memórias" description={error} />;
  if (loading) return <SurfaceLoading label="Carregando memórias" compact={compact} />;
  if (!memories.length) return <SurfaceState title="Nenhuma memória por aqui" description="Experimente outros filtros ou registre uma nova memória." />;
  return (
    <div className="space-y-7">
      {groupMemories(memories, zone, 'day').map((group) => (
        <section key={group.key} className="space-y-3">
          {mode ? <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/95 py-2 backdrop-blur"><time dateTime={group.key} className="jardim-editorial text-4xl leading-none text-primary">{group.key.slice(-2)}</time><div className="min-w-0 flex-1"><h2 className="text-sm font-medium">{new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(group.key+'T12:00:00Z'))}</h2><p className="text-xs capitalize text-muted-foreground">{new Intl.DateTimeFormat('pt-BR',{weekday:'long',timeZone:'UTC'}).format(new Date(group.key+'T12:00:00Z'))}</p></div><span className="text-xs text-muted-foreground">{group.memories.length} {group.memories.length===1?'memória':'memórias'}</span></header> : <h2 className="text-xs font-medium text-muted-foreground">{group.label}</h2>}
          <div className={mode==='album'?'grid grid-cols-2 items-start gap-2':mode==='compact'?'divide-y divide-border':'space-y-3 border-l border-border pl-3'}>
            {group.memories.map((memory) => (
              <MemoryCard key={memory.id} memory={memory} compact={compact} album={mode==='album'} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
