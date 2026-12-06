import type { CSSProperties } from 'react';
import type { TimelineSearch } from '../../../utils/timeline-context';
import type { Memory } from '@rodkisten/jardim-contracts';
import { timelineKind } from '../../../utils/timeline-presentation';
import { TimelineMediaStack } from './TimelineMediaStack';
import { timelineMediaLinks } from '../../../utils/timeline-spotify';
import { feedStacks } from '../../../utils/feed-stacks';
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
            {feedStacks(memories, (memory) => {
              if (!memory.tags.some((tag) => tag === 'spotify' || tag === 'youtube' || tag === 'vimeo')) return undefined;
              const links = timelineMediaLinks(memory);
              return links.find((href) => /\/(playlist|album|show)\//.test(href)) ?? (links.length === 1 ? links[0] : undefined);
            }, (memory) => memory.createdAt).map((stack, index) => {
              const memory = stack[0]!;
              return (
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
                {memory.tags.some((tag) => tag === 'spotify' || tag === 'youtube' || tag === 'vimeo') && timelineMediaLinks(memory).length > 0 ? (
                  <TimelineMediaStack memories={stack} />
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
            ); })}
          </div>
  );
}
