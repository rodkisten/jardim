import { evidenceSchema, type Evidence } from "./foundation";
import { projectEntry } from "./projection";
import type { SearchEntry, SearchSnapshot } from "./search-snapshot";
import { discoverConnections, type SemanticDiscovery } from "./semantic-discovery";

type Support = { evidence: Evidence; similarity?: number };
type Suggestion = { contextId: string; reason: "mention" | "neighbor"; supports: Support[] };
type Duplicate = { entryId: string; reason: "same-original" | "similar-passage"; evidence: Evidence; similarity?: number };
type Theme = { term: string; evidence: Evidence[] };
export type OrganizationSuggestions = {
  contexts: Suggestion[];
  duplicates: Duplicate[];
  themes: Theme[];
};
export type OrganizationReport = SemanticDiscovery & { organization: OrganizationSuggestions };

const stop = new Set(("ainda agora aquele aquela antes aqui assim ate cada como coisa coisas depois desde durante entre essa esse esta este estava isso isto mais mesmo muita muito nada nossa nosso onde outra outro para pelo pela pelos pelas porque quando quem sempre sendo sobre somente tambem tanto tinha todas todos tudo voce voces with this that from have were been they their there then than about into after before would could should which what when where some more very just only your them these those").split(" "));

function words(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}]+/gu) ?? [];
}

function exactText(text: string) {
  return text.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

function evidenceFor(entry: SearchEntry, snapshot: SearchSnapshot) {
  const projection = projectEntry(entry, new Map(snapshot.contexts.map((item) => [item.id, item])));
  return projection.parts.filter((part) =>
    part.source !== "context" && part.source !== "date"
  ).map((part) => evidenceSchema.parse({ ...part, entryId: entry.id, fingerprint: projection.fingerprint }));
}

function mention(name: string, parts: Evidence[]) {
  const token = words(name).join(" ");
  if (token.length < 3) return undefined;
  return parts.find((part) => (" " + words(part.text).join(" ") + " ").includes(" " + token + " "));
}

function suggestContexts(snapshot: SearchSnapshot, anchor: SearchEntry, parts: Evidence[], discovery: SemanticDiscovery) {
  const selected = new Set(anchor.contextIds ?? []);
  const active = new Map(snapshot.entries.map((item) => [item.id, item]));
  const suggestions: Suggestion[] = [];
  for (const context of snapshot.contexts) {
    if (selected.has(context.id)) continue;
    const direct = mention(context.name, parts);
    const neighbors = discovery.hits.flatMap((hit) =>
      hit.score >= 0.9 && active.get(hit.id)?.contextIds?.includes(context.id)
        ? [{ evidence: hit.evidence, similarity: hit.score }]
        : [],
    );
    if (!direct && !neighbors.length) continue;
    suggestions.push({ contextId: context.id, reason: direct ? "mention" : "neighbor", supports: [...(direct ? [{ evidence: direct }] : []), ...neighbors].slice(0, 3) });
  }
  return suggestions.sort((a, b) =>
    Number(b.reason === "mention") - Number(a.reason === "mention") ||
    b.supports.length - a.supports.length || a.contextId.localeCompare(b.contextId)
  ).slice(0, 8);
}

function suggestDuplicates(snapshot: SearchSnapshot, anchor: SearchEntry, discovery: SemanticDiscovery) {
  const original = exactText(anchor.original);
  const result: Duplicate[] = [];
  for (const entry of snapshot.entries) {
    if (entry.id === anchor.id || original.length < 24 || exactText(entry.original) !== original) continue;
    const evidence = evidenceFor(entry, snapshot).find((part) => part.source === "original");
    if (evidence) result.push({ entryId: entry.id, reason: "same-original", evidence });
    if (result.length === 5) return result;
  }
  const seen = new Set(result.map((item) => item.entryId));
  for (const hit of discovery.hits) {
    if (hit.score < 0.95 || seen.has(hit.id)) continue;
    result.push({ entryId: hit.id, reason: "similar-passage", evidence: hit.evidence, similarity: hit.score });
  }
  return result.slice(0, 5);
}

function recurringThemes(parts: Evidence[], discovery: SemanticDiscovery) {
  const counts = new Map<string, Map<string, Evidence>>();
  for (const part of [...parts, ...discovery.hits.map((hit) => hit.evidence)]) {
    for (const word of new Set(words(part.text))) {
      if (word.length < 4 || stop.has(word) || !/\p{L}/u.test(word)) continue;
      const sources = counts.get(word) ?? new Map<string, Evidence>();
      if (!sources.has(part.entryId)) sources.set(part.entryId, part);
      counts.set(word, sources);
    }
  }
  return [...counts].filter(([, sources]) => sources.size >= 2)
    .sort(([a, left], [b, right]) => right.size - left.size || a.localeCompare(b, "pt-BR"))
    .slice(0, 6).map(([term, sources]) => ({ term, evidence: [...sources.values()].slice(0, 3) }));
}

// Never infer identity or mutate the source. Every recommendation cites a current entry.
export async function organizeMemory(snapshot: SearchSnapshot, anchorId: string): Promise<OrganizationReport> {
  const discovery = await discoverConnections(snapshot, [anchorId]);
  const anchor = snapshot.entries.find((item) => item.id === anchorId);
  if (!anchor) return { ...discovery, organization: { contexts: [], duplicates: [], themes: [] } };
  const parts = evidenceFor(anchor, snapshot);
  return { ...discovery, organization: {
    contexts: suggestContexts(snapshot, anchor, parts, discovery),
    duplicates: suggestDuplicates(snapshot, anchor, discovery),
    themes: recurringThemes(parts, discovery),
  } };
}
