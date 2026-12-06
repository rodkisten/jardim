import type { Memory } from '@rodkisten/jardim-contracts';
import { Link } from '@tanstack/react-router';
import { SpotifyTimelineRow } from '../../../components/SpotifyTimelineRow';
import { spotifyLinks } from '../../../utils/timeline-spotify';

export function TimelineMediaStack({ memories }: { memories: Memory[] }) {
  const first = memories[0];
  if (!first) return null;
  const links = spotifyLinks(first);
  const context = links.find((href) => /\/(playlist|album|show)\//.test(href));
  return (
    <div className="space-y-2">
      {(context ? [context] : links).map((href) => <SpotifyTimelineRow key={href} href={href} title={context ? undefined : first.title} />)}
      <details className="rounded-xl border border-border bg-card px-3 py-2">
        <summary className="cursor-pointer text-sm text-muted-foreground">
          {memories.length} {memories.length === 1 ? 'registro' : 'registros'} · detalhes
        </summary>
        <div className="mt-2 divide-y divide-border">
          {memories.map((memory) => (
            <Link key={memory.id} to="/memories/$id" params={{ id: memory.id }} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="min-w-0 truncate">{memory.title}</span>
              <time className="shrink-0 text-xs text-muted-foreground" dateTime={memory.createdAt}>{new Date(memory.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
            </Link>
          ))}
        </div>
      </details>
    </div>
  );
}
