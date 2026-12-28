import { ActivityStack } from "../../activity/components/ActivityStack";
import { activityStackKey } from "../../activity/lib/stack-key";
import { TimelineMotion } from "../../../components/TimelineMotion";
import { useTimelineSpotifyMetadata } from "../hooks/useTimelineSpotifyMetadata";
import type { LocalListening } from "../../../utils/music-insights-local";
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
  albums: ReadonlyMap<string, { artist: string; album: string }>,
) {
  if (memory.id.startsWith("activity:")) return undefined;
  if (!isMedia(memory)) return githubStackKey(memory);
  const links = timelineMediaLinks(memory);
  const explicit = links.find((href) => /\/(playlist|album|show)\//.test(href));
  if (explicit) {
    const playlist =
      /^https:\/\/open\.spotify\.com\/playlist\/([A-Za-z0-9]{22})$/.exec(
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
  // Metadata improves grouping, but must never gate the memory list.
  const { albums, resolveListening } = useTimelineSpotifyMetadata(memories);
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
      ).map((stack) => {
        const memory = stack[0]!;
        return (
          <TimelineMotion
            key={memory.id}
            data-timeline-id={memory.id}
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
