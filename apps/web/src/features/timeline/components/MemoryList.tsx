import type { CSSProperties } from 'react';
import { useMemoryListLayout } from '../hooks/useMemoryListLayout';
import type { TimelineSearch } from '../../../utils/timeline-context';
import type { Memory } from '@rodkisten/jardim-contracts';
import { timelineSummary, timelineKind } from '../../../utils/timeline-presentation';
import { SpotifyTimelineRow } from '../../../components/SpotifyTimelineRow';
import { spotifyTracks } from '../../../utils/timeline-spotify';
import { MemoryCard } from '../../../components/MemoryCard';
import { SurfaceLoading, SurfaceState } from '../../../components/SurfaceState';
export function MemoryList({
  memories,
  loading,
  error,
  context,
  compact = false,
  mode,
}: {
  memories: Memory[];
  loading: boolean;
  error: string | null;
  context?: TimelineSearch;
  compact?: boolean;
  mode?: 'editorial' | 'compact' | 'album';
}) {
  const { root, virtual, windowList, rendered, margin } = useMemoryListLayout(memories, mode, loading, error);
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
    <div
      ref={root}
      className={virtual ? 'relative' : 'space-y-7'}
      style={virtual ? { height: windowList.getTotalSize() } : undefined}
    >
      {rendered.map(({ group, item, full, first, key }) => (
        <section
          key={key}
          ref={item ? windowList.measureElement : undefined}
          data-index={item?.index}
          style={
            item
              ? {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${item.start - margin}px)`,
                }
              : undefined
          }
          data-timeline-day={mode ? group.key : undefined}
          className={
            'space-y-3 scroll-mt-20 ' + (virtual && first && item?.index !== 0 ? 'pt-6' : '')
          }
        >
          {first &&
            (mode ? (
              <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/95 py-2 backdrop-blur">
                <time
                  dateTime={group.key}
                  className="jardim-editorial text-4xl leading-none text-primary"
                >
                  {group.key.slice(-2)}
                </time>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-medium">
                    {new Intl.DateTimeFormat('pt-BR', {
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    }).format(new Date(group.key + 'T12:00:00Z'))}
                  </h2>
                  <p className="text-xs capitalize text-muted-foreground">
                    {new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(
                      new Date(group.key + 'T12:00:00Z'),
                    )}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {full.memories.length} {full.memories.length === 1 ? 'memória' : 'memórias'}
                </span>
              </header>
            ) : (
              <h2 className="text-xs font-medium text-muted-foreground">{group.label}</h2>
            ))}
          {!first && mode && (
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 py-1 text-xs text-muted-foreground backdrop-blur">
              <time dateTime={group.key}>
                {new Intl.DateTimeFormat('pt-BR', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC',
                }).format(new Date(group.key + 'T12:00:00Z'))}
              </time>
              <span>Continuação</span>
            </header>
          )}
          {first && mode === 'editorial' && full.memories.length >= 3 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {Object.entries(timelineSummary(full.memories))
                .filter(([, count]) => count > 0)
                .map(([kind, count]) => (
                  <span key={kind}>
                    {count}{' '}
                    {
                      (
                        {
                          music: 'música',
                          video: 'vídeo',
                          media: 'memória com mídia',
                          reflection: 'reflexão',
                          note: 'nota',
                        } as Record<string, string>
                      )[kind]
                    }
                    {count > 1 ? 's' : ''}
                  </span>
                ))}
            </div>
          )}
          <div
            className={
              mode === 'album'
                ? 'grid grid-cols-2 items-start gap-2'
                : mode === 'compact'
                  ? 'divide-y divide-border'
                  : 'space-y-1 border-l border-border pl-3'
            }
          >
            {group.memories.map((memory, index) => (
              <div
                key={memory.id}
                data-timeline-id={memory.id}
                style={{ '--timeline-index': Math.min(index, 5) } as CSSProperties}
                className={
                  'timeline-entry ' +
                  (mode === 'album' &&
                  ['music', 'video', 'media', 'reflection'].includes(timelineKind(memory))
                    ? 'col-span-2 min-w-0'
                    : 'min-w-0')
                }
              >
                {mode && memory.tags.includes('spotify') && spotifyTracks(memory).length > 0 ? (
                  spotifyTracks(memory).map((href) => (
                    <SpotifyTimelineRow key={href} href={href} title={memory.title} />
                  ))
                ) : (
                  <MemoryCard
                    context={context}
                    memory={memory}
                    compact={compact}
                    album={mode === 'album'}
                    timeline={!!mode}
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
