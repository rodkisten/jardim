import type { CSSProperties } from 'react';
import type { TimelineSearch } from '../../../utils/timeline-context';
import type { Memory } from '@rodkisten/jardim-contracts';
import { timelineKind } from '../../../utils/timeline-presentation';
import { SpotifyTimelineRow } from '../../../components/SpotifyTimelineRow';
import { spotifyTracks } from '../../../utils/timeline-spotify';
import { MemoryCard } from '../../memory/components/MemoryCard';
type Mode = 'editorial' | 'compact' | 'album' | undefined;
export function TimelineEntries({ memories, mode, compact, context }: { memories: Memory[]; mode: Mode; compact: boolean; context?: TimelineSearch }) {
  return (
          <div
            className={
              mode === 'album'
                ? 'grid grid-cols-2 items-start gap-2'
                : mode === 'compact'
                  ? 'divide-y divide-border'
                  : 'space-y-1 border-l border-border pl-3'
            }
          >
            {memories.map((memory, index) => (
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
  );
}
