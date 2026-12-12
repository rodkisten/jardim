import type { Memory } from "@rodkisten/jardim-contracts";
import { attachmentIds } from "./attachments";
import { extractLinks } from "./link-preview";
import { culturalLink } from "./cultural-link";
export function timelineKind(memory: Memory) {
  const blocks = memory.richDocument?.content ?? [];
  const links = extractLinks(memory.body);
  if (
    links.some((url) => culturalLink(url)?.provider === "Spotify") ||
    memory.tags.includes("spotify")
  )
    return "music";
  if (
    memory.tags.includes("youtube") ||
    links.some((url) => culturalLink(url)?.provider === "YouTube")
  )
    return "video";
  if (
    attachmentIds(memory.body).length ||
    blocks.some(
      (node) =>
        typeof node === "object" &&
        node !== null &&
        "type" in node &&
        node.type === "jardimMedia",
    )
  )
    return "media";
  return memory.body.length > 280 ? "reflection" : "note";
}
export function timelineSummary(memories: Memory[]) {
  const counts = { music: 0, video: 0, media: 0, reflection: 0, note: 0 };
  for (const memory of memories) counts[timelineKind(memory)]++;
  return counts;
}
