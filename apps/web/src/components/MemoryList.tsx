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
}: {
  memories: Memory[];
  loading: boolean;
  error: string | null;
  compact?: boolean;
}) {
  if (error)
    return <SurfaceState error title="Não foi possível abrir as memórias" description={error} />;
  if (loading) return <SurfaceLoading label="Carregando memórias" compact={compact} />;
  if (!memories.length)
    return (
      <SurfaceState
        title="Nenhuma memória por aqui"
        description="Experimente outros filtros ou registre uma nova memória."
      />
    );
  return (
    <div className="space-y-5">
      {groupMemories(memories, zone, 'day').map((group) => (
        <section key={group.key} className="space-y-3">
          <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
            {group.label}
          </h2>
          <div className="space-y-3 border-l border-border pl-3">
            {group.memories.map((memory) => (
              <MemoryCard key={memory.id} memory={memory} compact={compact} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
