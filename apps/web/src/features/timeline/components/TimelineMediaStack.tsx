import { useState } from "react";
import { DisplayDate } from "../../../components/DisplayDate";
import type { LocalListening } from "../../../utils/music-insights-local";
import type { Memory } from "@rodkisten/jardim-contracts";
import { ChevronDown, Layers } from "lucide-react";
import { isRealNote } from "../../../utils/note-navigation";
import { Link } from "@tanstack/react-router";
import { MediaArtworkCard } from "../../../components/MediaArtworkCard";
import { timelineMediaLinks } from "../../../utils/timeline-spotify";
import { culturalLink } from "../../../utils/cultural-link";

export function TimelineMediaStack({
  memories,
  listening,
  resolveListening,
  previewAlbum,
}: {
  memories: Memory[];
  listening?: LocalListening;
  resolveListening?: (memory: Memory) => LocalListening | undefined;
  previewAlbum?: { artist: string; album: string };
}) {
  const [expanded, setExpanded] = useState(false);
  const first = memories[0];
  if (!first) return null;
  const links = timelineMediaLinks(first);
  const playlist = listening?.playbackContext?.startsWith("spotify:playlist:")
    ? "https://open.spotify.com/playlist/" +
      listening.playbackContext.split(":")[2]
    : undefined;
  const album =
    memories.length > 1 && listening?.albumId
      ? "https://open.spotify.com/album/" + listening.albumId
      : undefined;
  const context =
    links.find((href) => /\/(playlist|album|show)\//.test(href)) ??
    playlist ??
    album;
  const distinct = new Set(
    memories.flatMap(timelineMediaLinks).filter((href) => href !== context),
  );
  const stacked = memories.length > 1;
  const isPlaylist = !!context?.includes("/playlist/");
  const isAlbum =
    !!context?.includes("/album/") ||
    (stacked &&
      !context &&
      !!(listening?.album || previewAlbum?.album) &&
      distinct.size > 1);
  const heading = isPlaylist
    ? undefined
    : isAlbum
      ? (listening?.album ?? previewAlbum?.album)
      : context || links.length > 1
        ? undefined
        : (listening?.title ?? first.title);
  const subtitle = isPlaylist
    ? undefined
    : listening
      ? [listening.artist, isAlbum ? undefined : listening.album]
          .filter(Boolean)
          .join(" · ")
      : previewAlbum
        ? [previewAlbum.artist, isAlbum ? undefined : previewAlbum.album]
            .filter(Boolean)
            .join(" · ")
        : undefined;
  return (
    <div className="space-y-2">
      <div
        className={stacked ? "relative isolate space-y-2 pb-2" : "space-y-2"}
      >
        {stacked && (
          <div
            aria-hidden="true"
            className="absolute inset-x-3 bottom-0 top-3 -z-10 rounded-2xl border border-border bg-muted"
          />
        )}
        {(context ? [context] : links).map((href) => (
          <MediaArtworkCard
            key={href}
            href={href}
            ambientIdentity={first.id + ":" + href}
            provider={culturalLink(href)?.provider}
            title={heading}
            subtitle={subtitle}
            lookupListening={!subtitle}
          />
        ))}
      </div>
      {!stacked &&
        (isRealNote(first) ? (
          <Link
            to="/memories/$id"
            params={{ id: first.id }}
            className="block px-2 text-xs text-muted-foreground"
          >
            <time dateTime={first.createdAt}>
              {<DisplayDate value={first.createdAt} />}
            </time>
          </Link>
        ) : (
          <time
            className="block px-2 text-xs text-muted-foreground"
            dateTime={first.createdAt}
          >
            <DisplayDate value={first.createdAt} />
          </time>
        ))}
      {stacked && (
        <details onToggle={event => setExpanded(event.currentTarget.open)} className="group rounded-xl border border-border bg-card px-3 py-2">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-muted-foreground [&::-webkit-details-marker]:hidden">
            <Layers className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">
              {memories.length} reproduções
              {distinct.size > 1
                ? " · " +
                  distinct.size +
                  (isAlbum || isPlaylist ? " faixas" : " mídias distintas")
                : ""}
            </span>
            <ChevronDown
              className="size-4 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="mt-2 space-y-3">
            {expanded && memories.map((memory) => {
              const track = resolveListening?.(memory);
              const trackLinks = timelineMediaLinks(memory).filter(href => /\/track\//.test(href));
              if (trackLinks.length) return (
                <div key={memory.id} className="space-y-1">
                  {trackLinks.map(href => <MediaArtworkCard key={href} href={href} title={track?.title ?? memory.title} subtitle={track ? [track.artist, track.album].filter(Boolean).join(" · ") : undefined} ambientIdentity={memory.id + ":" + href} />)}
                  <time className="block px-2 text-xs text-muted-foreground" dateTime={memory.createdAt}><DisplayDate value={memory.createdAt} /></time>
                </div>
              );
              const content = (
                <>
                  <span className="min-w-0">
                    <span className="block truncate">
                      {track?.title ?? memory.title}
                    </span>
                    {track && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {[track.artist, track.album, track.playedMs === undefined ? undefined : `${Math.floor(track.playedMs / 60000)}:${String(Math.floor(track.playedMs / 1000) % 60).padStart(2, "0")}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </span>
                  <time
                    className="shrink-0 text-xs text-muted-foreground"
                    dateTime={memory.createdAt}
                  >
                    <DisplayDate value={memory.createdAt} />
                  </time>
                </>
              );
              const className =
                "flex items-center justify-between gap-3 py-3 text-sm";
              return isRealNote(memory) ? (
                <Link
                  key={memory.id}
                  to="/memories/$id"
                  params={{ id: memory.id }}
                  className={className}
                >
                  {content}
                </Link>
              ) : (
                <div key={memory.id} className={className}>
                  {content}
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}
