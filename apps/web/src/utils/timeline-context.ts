import type { Memory } from "@rodkisten/jardim-contracts";
import {
  localDay,
  selectMemories,
  sources,
  validTimelineDay,
  type Period,
  memorySource,
} from "./timeline";
import { attachmentIds } from "./attachments";
import { extractLinks } from "./link-preview";

export type TimelineSearch = {
  period?: string;
  source?: string;
  q?: string;
  media?: string;
  sort?: string;
  density?: string;
  date?: string;
};
export function parseTimelineSources(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return [
    ...new Set(value.split(",").filter((key) => Object.hasOwn(sources, key))),
  ];
}
export function parseTimelineSearch(
  search: Record<string, unknown>,
): TimelineSearch {
  return {
    date: validTimelineDay(search.date),
    period:
      typeof search.period === "string" &&
      ["all", "day", "week", "month", "year", "anniversary"].includes(
        search.period,
      )
        ? search.period
        : undefined,
    source: parseTimelineSources(search.source).join(",") || undefined,
    q: typeof search.q === "string" ? search.q.slice(0, 500) : undefined,
    media:
      search.media === "attachments" || search.media === "links"
        ? search.media
        : undefined,
    sort: search.sort === "oldest" ? "oldest" : undefined,
    density:
      search.density === "compact" || search.density === "album"
        ? search.density
        : undefined,
  };
}
export function selectTimelineContext(
  memories: Memory[],
  search: TimelineSearch,
  zone: string,
  now = new Date(),
  imageText?: ReadonlyMap<string, string>,
) {
  const safe = parseTimelineSearch(search);
  const selected = parseTimelineSources(safe.source);
  const result = selectMemories(memories, {
    period: (safe.period ?? "all") as Period,
    source: "all",
    anchor: safe.date ?? localDay(now, zone),
    query: safe.q ?? "",
    timeZone: zone,
    imageText,
  })
    .filter(
      (memory) => !selected.length || selected.includes(memorySource(memory)),
    )
    .filter((memory) =>
      safe.media === "attachments"
        ? attachmentIds(memory.body).length > 0
        : safe.media === "links"
          ? extractLinks(memory.body).length > 0
          : true,
    );
  return safe.sort === "oldest" ? result.reverse() : result;
}
