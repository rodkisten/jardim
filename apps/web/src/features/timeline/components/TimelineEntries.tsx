import { useEffect, useState, type CSSProperties } from 'react';
import { loadLink } from '../../../utils/link-cache';
import { spotifyPreviewAlbum } from '../../../utils/spotify-preview-album';
import { musicDB, type LocalListening } from '../../../utils/music-insights-local';
import type { TimelineSearch } from '../../../utils/timeline-context';
import type { Memory } from '@rodkisten/jardim-contracts';
import { timelineKind } from '../../../utils/timeline-presentation';
import { TimelineMediaStack } from './TimelineMediaStack';
import { timelineMediaLinks } from '../../../utils/timeline-spotify';
import { feedStacks } from '../../../utils/feed-stacks';
import { MemoryCard } from '../../memory/components/MemoryCard';
type Mode = 'editorial' | 'compact' | 'album' | undefined;
export function TimelineEntries({ memories, mode, compact, context }: { memories: Memory[]; mode: Mode; compact: boolean; context?: TimelineSearch }) {
  const [listening, setListening] = useState<Map<string, LocalListening[]>>(new Map());
  useEffect(() => {
    let active = true;
    const ids = [...new Set(memories.flatMap(timelineMediaLinks).map((href) => /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})$/.exec(href)?.[1]).filter((id): id is string => !!id))];
    void musicDB.listening.where('trackId').anyOf(ids.map((id) => 'spotify:track:' + id)).toArray().then((rows) => {
      const grouped = new Map<string, LocalListening[]>();
      for (const row of rows) {
        const list = grouped.get(row.trackId) ?? [];
        list.push(row);
        grouped.set(row.trackId, list);
      }
      if (active) setListening(grouped);
    }).catch(() => {});
    return () => { active = false; };
  }, [memories]);
  const [albums, setAlbums] = useState<Map<string, { artist: string; album: string }>>(new Map());
  useEffect(() => {
    const controller = new AbortController();
    const urls = [...new Set(memories.flatMap(timelineMediaLinks).filter((href) => href.startsWith('https://open.spotify.com/track/')))];
    void (async () => {
      const found = new Map<string, { artist: string; album: string }>();
      for (let i = 0; i < urls.length && !controller.signal.aborted; i += 6) {
        await Promise.all(urls.slice(i, i + 6).map(async (href) => {
          const preview = await loadLink(href, controller.signal);
          const album = spotifyPreviewAlbum(preview?.description);
          if (album) found.set(href, album);
        }));
        if (!controller.signal.aborted) setAlbums(new Map(found));
      }
    })().catch(() => {});
    return () => controller.abort();
  }, [memories]);
  const resolveListening = (memory: Memory) => {
    const href = timelineMediaLinks(memory).find((link) => link.includes('/track/'));
    const id = href?.split('/').pop();
    const rows = id ? listening.get('spotify:track:' + id) : undefined;
    return rows?.reduce<LocalListening | undefined>((best, row) => {
      const distance = Math.abs(Date.parse(row.occurredAt) - Date.parse(memory.createdAt));
      return distance <= 30 * 60_000 && (!best || distance < Math.abs(Date.parse(best.occurredAt) - Date.parse(memory.createdAt))) ? row : best;
    }, undefined);
  };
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
              const explicit = links.find((href) => /\/(playlist|album|show)\//.test(href));
              if (explicit) return explicit;
              if (links.length !== 1) return undefined;
              const row = resolveListening(memory);
              if (row?.playbackContext?.startsWith('spotify:playlist:')) return row.playbackContext;
              const preview = albums.get(links[0]!);
              const album = row?.album ? { artist: row.artist, album: row.album } : preview;
              return album ? JSON.stringify(['album', album.artist.trim().normalize('NFC').toLowerCase(), album.album.trim().normalize('NFC').toLowerCase()]) : row?.albumId ? 'album:' + row.albumId : links[0];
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
                  <TimelineMediaStack memories={stack} listening={resolveListening(memory)} resolveListening={resolveListening} previewAlbum={albums.get(timelineMediaLinks(memory)[0] ?? '')} />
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
