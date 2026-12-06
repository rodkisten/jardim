import type { Memory } from '@rodkisten/jardim-contracts';
import { ChevronDown, Layers } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { MediaArtworkCard } from '../../../components/MediaArtworkCard';
import { timelineMediaLinks } from '../../../utils/timeline-spotify';
import { culturalLink } from '../../../utils/cultural-link';

export function TimelineMediaStack({ memories }: { memories: Memory[] }) {
  const first = memories[0];
  if (!first) return null;
  const links = timelineMediaLinks(first);
  const context = links.find((href) => /\/(playlist|album|show)\//.test(href));
  const distinct = new Set(memories.flatMap(timelineMediaLinks).filter((href) => href !== context));
  const stacked = memories.length > 1;
  return (
    <div className="space-y-2">
      <div className={stacked ? 'relative isolate space-y-2 pb-2' : 'space-y-2'}>
        {stacked && <div aria-hidden="true" className="absolute inset-x-3 bottom-0 top-3 -z-10 rounded-2xl border border-border bg-muted" />}
      {(context ? [context] : links).map((href) => <MediaArtworkCard key={href} href={href} provider={culturalLink(href)?.provider} title={context || links.length > 1 ? undefined : first.title} />)}
      </div>
      {!stacked && <Link to="/memories/$id" params={{ id: first.id }} className="block px-2 text-xs text-muted-foreground"><time dateTime={first.createdAt}>{new Date(first.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time></Link>}
      {stacked && <details className="group rounded-xl border border-border bg-card px-3 py-2">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
          <Layers className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">
          {memories.length} {memories.length === 1 ? 'registro' : 'registros'}{context && distinct.size > 0 ? ' · ' + distinct.size + ' mídias distintas' : ''}
          </span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-2 divide-y divide-border">
          {memories.map((memory) => (
            <Link key={memory.id} to="/memories/$id" params={{ id: memory.id }} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0 truncate">{memory.title}</span>
              <time className="shrink-0 text-xs text-muted-foreground" dateTime={memory.createdAt}>{new Date(memory.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
            </Link>
          ))}
        </div>
      </details>}
    </div>
  );
}
