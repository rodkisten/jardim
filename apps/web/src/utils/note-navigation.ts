import type { Memory } from "@rodkisten/jardim-contracts";
import { selectTimelineContext, type TimelineSearch } from "./timeline-context";

/** Recognize stored integration records, not merely notes with media links or tags. */
export function isRealNote(memory: Memory): boolean {
  if (memory.id.startsWith("activity:")) return false;
  const tags = new Set(memory.tags.map((tag) => tag.toLowerCase()));
  const body = memory.body.trim();
  if (
    tags.has("captura") &&
    ["google", "youtube", "spotify", "imdb", "netflix"].some((tag) =>
      tags.has(tag),
    )
  )
    return false;
  if (
    tags.has("youtube") &&
    /^Vídeo observado no YouTube\s*\nhttps:\/\//.test(body)
  )
    return false;
  if (
    tags.has("spotify") &&
    (/(?:^|\n)Ouvida em: [^\n]+\nhttps:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}$/.test(
      body,
    ) ||
      /(?:^|\n)Reprodução registrada: [^\n]+\nhttps:\/\/open\.spotify\.com\/(?:track|episode)\/[A-Za-z0-9]{22}\nFonte: exportação Spotify$/.test(
        body,
      ))
  )
    return false;
  return true;
}

export function selectNoteNavigation(
  all: Memory[],
  id: string,
  context: TimelineSearch,
  zone: string,
) {
  const notes = all.filter(isRealNote);
  const filtered = selectTimelineContext(notes, context, zone);
  // Preserve filter context when it contains the current note, otherwise keep
  // chronological order but never fall back to an unfiltered activity list.
  const memories = filtered.some((memory) => memory.id === id)
    ? filtered
    : selectTimelineContext(notes, { sort: context.sort }, zone);
  const index = memories.findIndex((memory) => memory.id === id);
  return {
    memories,
    index,
    newer: index > 0 ? memories[index - 1] : undefined,
    older: index >= 0 ? memories[index + 1] : undefined,
  };
}
