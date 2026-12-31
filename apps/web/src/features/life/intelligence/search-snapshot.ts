import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";

export type SearchEntry = Pick<
  LifeEntry,
  | "id"
  | "kind"
  | "title"
  | "original"
  | "narrative"
  | "document"
  | "temporal"
  | "contextIds"
>;
export type SearchContext = Pick<LifeContext, "id" | "name">;

export interface SearchSnapshot {
  entries: SearchEntry[];
  contexts: SearchContext[];
}

export function searchSnapshot(
  entries: readonly LifeEntry[],
  contexts: readonly LifeContext[],
): SearchSnapshot {
  return {
    entries: entries.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      title: entry.title,
      original: entry.original,
      narrative: entry.narrative,
      document: entry.document,
      temporal: entry.temporal,
      contextIds: entry.contextIds,
    })),
    contexts: contexts.map(({ id, name }) => ({ id, name })),
  };
}
