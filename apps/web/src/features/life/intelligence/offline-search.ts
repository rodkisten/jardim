import MiniSearch from "minisearch";
import type { SearchContext, SearchEntry } from "./search-snapshot";
import { foldMemoryText } from "../life-timeline";
import { evidenceSchema, searchQuerySchema, type Evidence } from "./foundation";
import { projectEntry, type Projection } from "./projection";
import { SyntheticVectorSearch } from "./synthetic-search";

type IndexedMemory = {
  id: string;
  title: string;
  body: string;
  context: string;
  date: string;
};

export type OfflineHit = {
  entryId: string;
  score: number;
  evidence: Evidence[];
  mode?: "synthetic-hybrid";
  syntheticVectorScore?: number;
};

function terms(value: string) {
  return foldMemoryText(value).match(/[\p{L}\p{N}]+/gu) ?? [];
}

function indexDocument(item: Projection): IndexedMemory {
  const fields = { id: item.id, title: "", body: "", context: "", date: "" };
  for (const part of item.parts) {
    const field =
      part.source === "title" ||
      part.source === "context" ||
      part.source === "date"
        ? part.source
        : "body";
    fields[field] += " " + part.text;
  }
  return fields;
}

// Reciprocal rank fusion: separate rankings, no incompatible score scales.
export function reciprocalRankFusion(
  rankings: readonly { ids: readonly string[]; weight: number }[],
) {
  const scores = new Map<string, number>();
  for (const { ids, weight } of rankings) {
    [...new Set(ids)].forEach((id, index) => {
      scores.set(id, (scores.get(id) ?? 0) + weight / (60 + index + 1));
    });
  }
  return [...scores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function temporalRank(items: Projection[], anchor?: Projection) {
  const dated = items.filter(
    (item) =>
      item.bounds &&
      (!anchor ||
        (anchor.bounds &&
          item.bounds.start <= anchor.bounds.end &&
          anchor.bounds.start <= item.bounds.end)),
  );
  return dated
    .sort(
      (a, b) =>
        (b.bounds?.end ?? "").localeCompare(a.bounds?.end ?? "") ||
        a.id.localeCompare(b.id),
    )
    .map((item) => item.id);
}

function matchesTerm(word: string, query: string) {
  return word === query || (query.length >= 3 && word.startsWith(query));
}

function mergeEvidence(evidence: Evidence[], extra?: Evidence): Evidence[] {
  if (!extra) return evidence;
  const present = evidence.some(
    (part) =>
      part.source === extra.source &&
      part.path === extra.path &&
      part.offset === extra.offset,
  );
  return present ? evidence : [extra, ...evidence].slice(0, 5);
}

function collectEvidence(item: Projection, queryTerms: string[]): Evidence[] {
  return item.parts
    .flatMap((part) => {
      const words = terms(part.text);
      const coverage = queryTerms.filter((query) =>
        words.some((word) => matchesTerm(word, query)),
      ).length;
      return coverage ? [{ part, coverage }] : [];
    })
    .sort((a, b) => b.coverage - a.coverage)
    .slice(0, 5)
    .map(({ part }) =>
      evidenceSchema.parse({
        ...part,
        entryId: item.id,
        fingerprint: item.fingerprint,
      }),
    );
}

export class OfflineLifeSearch {
  private readonly vectors = new SyntheticVectorSearch();
  private readonly projections = new Map<string, Projection>();
  private readonly index = new MiniSearch<IndexedMemory>({
    fields: ["title", "body", "context", "date"],
    tokenize: terms,
    searchOptions: {
      combineWith: "AND",
      prefix: (term) => term.length >= 3,
      boost: { title: 3, context: 2, date: 1.5 },
    },
  });

  // The caller supplies the current active snapshot, never history or outbox.
  reconcile(
    entries: readonly SearchEntry[],
    contexts: readonly SearchContext[],
  ) {
    const active = new Set(entries.map((entry) => entry.id));
    const names = new Map(contexts.map((context) => [context.id, context]));
    for (const id of this.projections.keys()) {
      if (!active.has(id)) this.remove(id);
    }
    for (const entry of entries) {
      const next = projectEntry(entry, names);
      if (this.projections.get(entry.id)?.signature === next.signature)
        continue;
      this.remove(entry.id);
      this.index.add(indexDocument(next));
      this.projections.set(entry.id, next);
    }
  }

  private remove(id: string) {
    const previous = this.projections.get(id);
    if (!previous) return;
    this.index.remove(indexDocument(previous));
    this.projections.delete(id);
    this.vectors.remove(id);
  }

  clear() {
    this.index.removeAll();
    this.projections.clear();
    this.vectors.clear();
  }

  search(input: unknown): OfflineHit[] {
    const parsed = searchQuerySchema.safeParse(input);
    if (!parsed.success) return [];
    const { text, limit, anchorId, mode } = parsed.data;
    if (mode !== "synthetic-hybrid") this.vectors.clear();
    const queryTerms = terms(text);
    if (!queryTerms.length) return [];
    const lexical = this.index
      .search(queryTerms.join(" "))
      .filter((hit) => hit.id !== anchorId)
      .sort(
        (a, b) => b.score - a.score || String(a.id).localeCompare(String(b.id)),
      )
      .map((hit) => String(hit.id));
    const candidates = lexical.flatMap((id) => {
      const item = this.projections.get(id);
      return item ? [item] : [];
    });
    const anchor = anchorId ? this.projections.get(anchorId) : undefined;
    const temporal =
      anchorId && !anchor ? [] : temporalRank(candidates, anchor);
    if (mode === "synthetic-hybrid") {
      return this.hybrid(text, limit, anchorId, lexical, temporal, queryTerms);
    }
    return reciprocalRankFusion([
      { ids: lexical, weight: 1 },
      { ids: temporal, weight: 0.2 },
    ])
      .slice(0, limit)
      .flatMap(([entryId, score]) => {
        const item = this.projections.get(entryId);
        return item
          ? [{ entryId, score, evidence: collectEvidence(item, queryTerms) }]
          : [];
      });
  }
  private hybrid(
    text: string,
    limit: number,
    anchorId: string | undefined,
    lexical: string[],
    temporal: string[],
    queryTerms: string[],
  ): OfflineHit[] {
    const vector = new Map(
      this.vectors
        .search(this.projections.values(), text, limit, anchorId)
        .map((hit) => [hit.id, hit]),
    );
    return reciprocalRankFusion([
      { ids: lexical, weight: 1 },
      { ids: [...vector.keys()], weight: 1 },
      { ids: temporal, weight: 0.2 },
    ])
      .slice(0, limit)
      .flatMap(([entryId, score]) => {
        const item = this.projections.get(entryId);
        if (!item) return [];
        const evidence = collectEvidence(item, queryTerms);
        const hit = vector.get(entryId);
        return [
          {
            entryId,
            score,
            evidence: mergeEvidence(evidence, hit?.evidence),
            mode: "synthetic-hybrid" as const,
            syntheticVectorScore: hit?.score,
          },
        ];
      });
  }
}
