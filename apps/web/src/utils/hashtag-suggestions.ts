import type { Memory } from "@rodkisten/jardim-contracts";
import { normalizeTag } from "./hashtags";

export type HashtagCandidate = { tag: string; count: number; lastUsed: string };

// Suggestions are derived from committed memories rather than a second mutable tag store.
export function hashtagCandidates(
  index: ReadonlyMap<string, Memory[]>,
): HashtagCandidate[] {
  return [...index].map(([tag, rows]) => ({
    tag,
    count: rows.length,
    lastUsed: rows.reduce(
      (last, row) => (row.createdAt > last ? row.createdAt : last),
      "",
    ),
  }));
}

export function suggestHashtags(
  candidates: readonly HashtagCandidate[],
  query: string,
  excluded: readonly string[] = [],
  limit = 6,
): HashtagCandidate[] {
  const q = query
    .trim()
    .replace(/^#/, "")
    .normalize("NFC")
    .toLocaleLowerCase("pt-BR");
  if (q && !normalizeTag(q)) return [];
  const hidden = new Set(excluded.map(normalizeTag).filter(Boolean));
  return candidates
    .filter((item) => !hidden.has(item.tag) && item.tag.includes(q))
    .sort(
      (a, b) =>
        Number(b.tag.startsWith(q)) - Number(a.tag.startsWith(q)) ||
        b.count - a.count ||
        b.lastUsed.localeCompare(a.lastUsed) ||
        a.tag.localeCompare(b.tag, "pt-BR"),
    )
    .slice(0, Math.min(20, Math.max(0, limit)));
}

export function inlineHashtagAtCursor(
  before: string,
): { query: string; length: number } | null {
  // Slash and word characters cannot precede the hash: ignore URL fragments and embedded words.
  const match = before.match(/(?:^|[\s(])#([\p{L}\p{N}\p{M}_-]{1,40})$/u);
  return match && normalizeTag(match[1])
    ? { query: match[1], length: match[1].length + 1 }
    : null;
}
