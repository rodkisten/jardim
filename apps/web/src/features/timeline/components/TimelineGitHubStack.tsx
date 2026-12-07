import type { Memory } from '@rodkisten/jardim-contracts';
import type { TimelineSearch } from '../../../utils/timeline-context';
import { ChevronDown, Layers } from 'lucide-react';
import { MemoryCard } from '../../memory/components/MemoryCard';
import { githubStackKey } from '../../../utils/timeline-github';

export function TimelineGitHubStack({
  memories,
  context,
  compact,
  album,
  timeline,
}: {
  memories: Memory[];
  context?: TimelineSearch;
  compact: boolean;
  album: boolean;
  timeline: boolean;
}) {
  const first = memories[0];
  if (!first) return null;
  return (
    <div className="min-w-0 space-y-2">
      <MemoryCard memory={first} {...{ context, compact, album, timeline }} />
      <details className="group rounded-xl border border-border bg-card px-3 py-2">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
          <Layers className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words">
            {githubStackKey(first)?.slice(7)} · {memories.length} atividades
          </span>
          <ChevronDown
            className="size-4 shrink-0 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="mt-2 space-y-2">
          {memories.slice(1).map((memory) => (
            <MemoryCard
              key={memory.id}
              memory={memory}
              {...{ context, compact, album, timeline }}
            />
          ))}
        </div>
      </details>
    </div>
  );
}
