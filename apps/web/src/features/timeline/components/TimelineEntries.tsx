import { ActivityStack } from "../../activity/components/ActivityStack";
import { activityStackKey } from "../../activity/lib/stack-key";
import { TimelineMotion } from "../../../components/TimelineMotion";
import { useEffect, useState, type CSSProperties } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { fetchSpotifyTrack } from "../../../utils/music-providers";
import { loadLink } from "../../../utils/link-cache";
import { spotifyPreviewAlbum } from "../../../utils/spotify-preview-album";
import {
  musicDB,
  type LocalListening,
} from "../../../utils/music-insights-local";
import type { TimelineSearch } from "../../../utils/timeline-context";
import type { Memory } from "@rodkisten/jardim-contracts";
import { timelineKind } from "../../../utils/timeline-presentation";
import { TimelineMediaStack } from "./TimelineMediaStack";
import { TimelineGitHubStack } from "./TimelineGitHubStack";
import { githubStackKey } from "../../../utils/timeline-github";
import { timelineMediaLinks } from "../../../utils/timeline-spotify";
import { feedStacks } from "../../../utils/feed-stacks";
import { MemoryCard } from "../../memory/components/MemoryCard";
type Mode = "editorial" | "compact" | "album" | undefined;
function isMedia(memory: Memory) {
  return memory.tags.some(
    (tag) => tag === "spotify" || tag === "youtube" || tag === "vimeo",
  );
}
function isGitHubStack(stack: Memory[]) {
  return stack.length > 1 && !!githubStackKey(stack[0]!);
}
function entryClass(memory: Memory, mode: Mode) {
  return mode === "album" &&
    ["music", "video", "media", "reflection"].includes(timelineKind(memory))
    ? "col-span-2 min-w-0"
    : "min-w-0";
}
function albumStackKey(
  row: LocalListening | undefined,
  preview: { artist: string; album: string } | undefined,
  href: string,
) {
  const album = row?.album ? { artist: row.artist, album: row.album } : preview;
  return album
    ? JSON.stringify([
        "album",
        album.artist.trim().normalize("NFC").toLowerCase(),
        album.album.trim().normalize("NFC").toLowerCase(),
      ])
    : row?.albumId
      ? "album:" + row.albumId
      : href;
}
function resolveStackKey(
  memory: Memory,
  resolveListening: (memory: Memory) => LocalListening | undefined,
  albums: Map<string, { artist: string; album: string }>,
) {
  if (memory.id.startsWith("activity:")) return undefined;
  if (!isMedia(memory)) return githubStackKey(memory);
  const links = timelineMediaLinks(memory);
  const explicit = links.find((href) => /\/(playlist|album|show)\//.test(href));
  if (explicit) {
    const playlist = /^https:\/\/open\.spotify\.com\/playlist\/([A-Za-z0-9]{22})$/.exec(
      explicit,
    );
    return playlist ? "spotify:playlist:" + playlist[1] : explicit;
  }
  if (links.length !== 1) return undefined;
  const row = resolveListening(memory);
  if (row?.playbackContext?.startsWith("spotify:playlist:"))
    return row.playbackContext;
  return albumStackKey(row, albums.get(links[0]!), links[0]!);
}
export function TimelineEntries({
  memories,
  mode,
  compact,
  context,
  activities,
}: {
  memories: Memory[];
  mode: Mode;
  compact: boolean;
  context?: TimelineSearch;
  activities?: ReadonlyMap<
    string,
    import("../../activity/lib/types").ActivityRecord
  >;
}) {
  const listening = useLiveQuery(async () => {
    const ids = [
      ...new Set(
        memories
          .flatMap(timelineMediaLinks)
          .filter((href) => href.startsWith("https://open.spotify.com/track/"))
          .map((href) => "spotify:track:" + href.split("/").pop()),
      ),
    ];
    const rows = await musicDB.listening.where("trackId").anyOf(ids).toArray();
    const grouped = new Map<string, LocalListening[]>();
    for (const row of rows) {
      const list = grouped.get(row.trackId) ?? [];
      list.push(row);
      grouped.set(row.trackId, list);
    }
    return grouped;
  }, [memories]);
  const [albums, setAlbums] = useState<
    Map<string, { artist: string; album: string }>
  >(new Map());
  useEffect(() => {
    const controller = new AbortController();
    const urls = [
      ...new Set(
        memories
          .flatMap(timelineMediaLinks)
          .filter((href) => href.startsWith("https://open.spotify.com/track/")),
      ),
    ];
    void (async () => {
      const found = new Map<string, { artist: string; album: string }>();
      for (let i = 0; i < urls.length && !controller.signal.aborted; i += 6) {
        await Promise.all(
          urls.slice(i, i + 6).map(async (href) => {
            try {
              const track = await fetchSpotifyTrack(
                href.split("/").pop()!,
                controller.signal,
              );
              found.set(href, {
                artist: track.artists.map((artist) => artist.name).join(", "),
                album: track.album.name,
              });
              return;
            } catch {
              if (controller.signal.aborted) return;
            }
            const preview = await loadLink(href, controller.signal);
            const album = spotifyPreviewAlbum(preview?.description);
            if (album) found.set(href, album);
          }),
        );
        if (!controller.signal.aborted) setAlbums(new Map(found));
      }
    })().catch(() => {});
    return () => controller.abort();
  }, [memories]);
  const resolveListening = (memory: Memory) => {
    const href = timelineMediaLinks(memory).find((link) =>
      link.includes("/track/"),
    );
    const id = href?.split("/").pop();
    const rows = id ? listening?.get("spotify:track:" + id) : undefined;
    return rows?.reduce<LocalListening | undefined>((best, row) => {
      const distance = Math.abs(
        Date.parse(row.occurredAt) - Date.parse(memory.createdAt),
      );
      return distance <= 30 * 60_000 &&
        (!best ||
          distance <
            Math.abs(
              Date.parse(best.occurredAt) - Date.parse(memory.createdAt),
            ))
        ? row
        : best;
    }, undefined);
  };
  return (
    <div
      className={
        mode === "album"
          ? "grid grid-cols-2 items-start gap-2"
          : mode === "compact"
            ? "divide-y divide-border"
            : "space-y-2"
      }
    >
      {feedStacks(
        memories,
        (memory) => {
          const activity = activities?.get(memory.id);
          if (activity) {
            const key = activityStackKey(activity);
            return key ? "activity:" + key : undefined;
          }
          return resolveStackKey(memory, resolveListening, albums);
        },
        (memory) => memory.createdAt,
      ).map((stack, index) => {
        const memory = stack[0]!;
        return (
          <TimelineMotion
            key={memory.id}
            data-timeline-id={memory.id}
            style={{ "--timeline-index": Math.min(index, 5) } as CSSProperties}
            className={entryClass(memory, mode)}
          >
            {activities?.has(memory.id) ? (
              <ActivityStack
                items={stack.flatMap((entry) => {
                  const activity = activities.get(entry.id);
                  return activity ? [activity] : [];
                })}
              />
            ) : memory.id.startsWith("activity:") ? (
              <article className="space-y-2 rounded-xl border border-border bg-card p-3">
                <div className="text-xs text-muted-foreground">
                  {memory.tags.includes("youtube") ? "YouTube" : "Google"}
                  {" · "}
                  {new Date(memory.createdAt).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
                <p className="break-words text-sm font-medium">
                  {memory.title}
                </p>
              </article>
            ) : isMedia(memory) && timelineMediaLinks(memory).length > 0 ? (
              <TimelineMediaStack
                memories={stack}
                listening={resolveListening(memory)}
                resolveListening={resolveListening}
                previewAlbum={albums.get(timelineMediaLinks(memory)[0] ?? "")}
              />
            ) : isGitHubStack(stack) ? (
              <TimelineGitHubStack
                memories={stack}
                context={context}
                compact={compact}
                album={mode === "album"}
                timeline={!!mode}
              />
            ) : (
              <MemoryCard
                context={context}
                memory={memory}
                compact={compact}
                album={mode === "album"}
                timeline={!!mode}
              />
            )}
          </TimelineMotion>
        );
      })}
    </div>
  );
}
