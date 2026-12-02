import { MemoryAttachments } from './memory-card/MemoryAttachments';
import { MemoryCardFooter } from './memory-card/MemoryCardFooter';
import type { TimelineSearch } from '../utils/timeline-context';
import { timelineKind } from '../utils/timeline-presentation';
import { memoryTransitionName, memoryTransitionEnabled } from '../utils/memory-transition';
import { RichMemory } from './RichMemory';
import { culturalLink } from '../utils/cultural-link';
import { SpotifyTimelineRow } from './SpotifyTimelineRow';
import { spotifyTracks } from '../utils/timeline-spotify';
import { SpotifyEmbed } from './SpotifyEmbed';
import { useState } from 'react';
import { LinkPreviews } from './LinkPreviews';
import { extractLinks } from '../utils/link-preview';
import { Link } from '@tanstack/react-router';
import { attachmentIds } from '../utils/attachments';
import {
  BookOpen,
  Music2,
  Video,
  CloudSun,
  Image,
  ArrowUpRight,
  MoreHorizontal,
} from 'lucide-react';
import { Card, CardContent } from '@rodkisten/girassol/react';
import type { Memory } from '@rodkisten/jardim-contracts';
import { memorySource, sources } from '../utils/timeline';

const icons = {
  diary: BookOpen,
  youtube: Video,
  spotify: Music2,
  culture: Image,
  weather: CloudSun,
};
export function MemoryCard({
  memory,
  context,
  compact = false,
  album = false,
  timeline = false,
}: {
  memory: Memory;
  context?: TimelineSearch;
  compact?: boolean;
  album?: boolean;
  timeline?: boolean;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const source = memorySource(memory);
  const kind = timelineKind(memory);
  const Icon = icons[source];
  const body = memory.body.replace(/\[anexo:[^\]]+\]/g, '').trim();
  const attachments = [...new Set(attachmentIds(memory.body))];
  const links = extractLinks(body);
  const spotify = links.find((link) => culturalLink(link)?.provider === 'Spotify');
  const structured = !!memory.richDocument?.content?.length;
  const excerpt = body.replace(/https?:\/\/[^\s<>]+/g, '').trim();
  return (
    <Card
      className={
        compact
          ? 'min-w-0 gap-0 rounded-none border-0 bg-transparent py-2 shadow-none'
          : album
            ? 'min-w-0 gap-1 py-2 ' + (kind === 'note' ? 'bg-muted/40' : '')
            : kind === 'reflection'
              ? 'min-w-0 gap-2 border-l-2 border-l-primary/50 py-4'
              : 'min-w-0 gap-2 py-3'
      }
    >
      <CardContent className={compact ? 'space-y-1 px-1' : album ? 'space-y-2 px-2' : 'space-y-3'}>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10">
            <Icon className="size-4 text-primary" />
          </span>
          <span className="min-w-0 truncate font-medium">
            {kind === 'music'
              ? 'Música'
              : kind === 'video'
                ? 'Vídeo'
                : kind === 'media'
                  ? 'Multimídia'
                  : kind === 'reflection'
                    ? 'Reflexão'
                    : sources[source]}
          </span>
          <time className="ml-auto" dateTime={new Date(memory.createdAt).toISOString()}>
            {new Date(memory.createdAt).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </time>
          <details className="relative">
            <summary
              aria-label="Ações da memória"
              className="cursor-pointer list-none rounded-md p-2 hover:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </summary>
            <div className="absolute right-0 z-20 mt-1 w-40 space-y-1 rounded-xl border border-border bg-card p-2 shadow-lg">
              <Link
                viewTransition={memoryTransitionEnabled()}
                to="/memories/$id"
                params={{ id: memory.id }}
                search={{ context }}
                className="block rounded-md p-2 hover:bg-muted"
              >
                Abrir memória
              </Link>
              {!compact && !structured && links.some((link) => link !== spotify) && (
                <button
                  type="button"
                  className="w-full rounded-md p-2 text-left hover:bg-muted"
                  onClick={() => setShowPreview((old) => !old)}
                >
                  {showPreview ? 'Ocultar preview' : 'Mostrar preview'}
                </button>
              )}
            </div>
          </details>
        </div>
        <h3
          className={
            compact
              ? 'break-words text-sm font-medium'
              : album
                ? 'jardim-editorial break-words text-base'
                : 'jardim-editorial break-words text-xl'
          }
        >
          <Link
            viewTransition={memoryTransitionEnabled()}
            className="flex items-start justify-between gap-2"
            to="/memories/$id"
            params={{ id: memory.id }}
                search={{ context }}
          >
            <span
              className="jardim-memory-transition-title"
              style={{ viewTransitionName: memoryTransitionName(memory.id) }}
            >
              {memory.title}
            </span>
            <ArrowUpRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
          </Link>
        </h3>
        {!compact && structured && <RichMemory memory={memory} preview compactSpotify={timeline} />}
        {!compact && !structured && spotify && !timeline && <SpotifyEmbed value={spotify} />}
        {timeline &&
          !structured &&
          spotifyTracks(memory).map((href) => <SpotifyTimelineRow key={href} href={href} />)}
        {!compact && !structured && excerpt && (
          <p className="line-clamp-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
            {excerpt}
          </p>
        )}
        {!compact && !structured && attachments.length > 0 && <MemoryAttachments attachments={attachments} />}
        {!compact && !structured && showPreview && links.some((link) => link !== spotify) && (
          <LinkPreviews
            text={links.find((link) => link !== spotify) ?? ''}
            fallback={
              <p className="text-xs text-muted-foreground">
                Preview indisponível ou desativado nas preferências.
              </p>
            }
          />
        )}
        <MemoryCardFooter memory={memory} context={context} compact={compact} attachments={attachments} links={links} />
      </CardContent>
    </Card>
  );
}
