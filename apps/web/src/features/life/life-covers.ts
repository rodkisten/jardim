import type { LifeEntry } from "./store";

// Covers are a presentation choice, never a new relationship or stored inference.
export const coverCandidateLimit = 8;

export function chapterCoverEntries(entries: LifeEntry[]) {
  const result = new Map<string, string[]>();
  const ordered = [...entries].sort((a, b) =>
    b.createdAt - a.createdAt || a.id.localeCompare(b.id),
  );
  for (const entry of ordered) {
    for (const id of new Set(entry.contextIds ?? [])) {
      const candidates = result.get(id) ?? [];
      if (candidates.length < coverCandidateLimit) {
        candidates.push(entry.id);
        result.set(id, candidates);
      }
    }
  }
  return result;
}
