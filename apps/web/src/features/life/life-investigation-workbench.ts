import type { LifeEntry } from "./store";
import { temporalBounds } from "./life-intelligence";

export const maxComparisonSources = 7;

export type DateQuality = "day" | "period" | "approximate" | "unknown";
export type ClueRelation = "all" | "shared" | "overlap" | "unrelated";
export interface InvestigationFilters {
  kind: "all" | LifeEntry["kind"];
  quality: "all" | DateQuality;
  contextId: string;
  relation: ClueRelation;
  from: string;
  to: string;
}
export const defaultInvestigationFilters: InvestigationFilters = {
  kind: "all",
  quality: "all",
  contextId: "",
  relation: "all",
  from: "",
  to: "",
};

export function dateQuality(entry: LifeEntry): DateQuality {
  if (entry.temporal.precision === "unknown") return "unknown";
  if (entry.temporal.approximate) return "approximate";
  return entry.temporal.precision === "day" ? "day" : "period";
}

export const dateQualityLabels: Record<DateQuality, string> = {
  day: "Dia registrado",
  period: "Período registrado",
  approximate: "Data aproximada",
  unknown: "Sem data",
};

export function evidenceGaps(entry: LifeEntry, validContextIds: ReadonlySet<string>) {
  const ids = entry.contextIds ?? [];
  return {
    quality: dateQuality(entry),
    linked: new Set(ids.filter((id) => validContextIds.has(id))).size,
    unavailable: new Set(ids.filter((id) => !validContextIds.has(id))).size,
  };
}

export function invalidInvestigationPeriod(filters: InvestigationFilters) {
  return Boolean(filters.from && filters.to && filters.from > filters.to);
}

export function matchesInvestigationFilters(
  entry: LifeEntry,
  filters: InvestigationFilters,
  clue?: { shared: number; period: boolean },
) {
  if (invalidInvestigationPeriod(filters)) return false;
  if (filters.kind !== "all" && entry.kind !== filters.kind) return false;
  if (filters.quality !== "all" && dateQuality(entry) !== filters.quality) return false;
  if (filters.contextId && !entry.contextIds?.includes(filters.contextId)) return false;
  if (filters.relation === "shared" && !clue?.shared) return false;
  if (filters.relation === "overlap" && !clue?.period) return false;
  if (filters.relation === "unrelated" && (clue?.shared || clue?.period)) return false;
  if (!filters.from && !filters.to) return true;
  const bounds = temporalBounds(entry.temporal);
  return Boolean(bounds &&
    (!filters.from || bounds.end >= filters.from) &&
    (!filters.to || bounds.start <= filters.to));
}

// Only registered intervals are used. An approximate value is not expanded
// into an invented interval, and unknown dates never use the creation date.
export function chronologicalEvidence(entries: LifeEntry[]) {
  const dated = entries.flatMap((entry) => {
    const bounds = temporalBounds(entry.temporal);
    return bounds ? [{ entry, ...bounds }] : [];
  });
  dated.sort((a, b) => a.start.localeCompare(b.start) ||
    a.end.localeCompare(b.end) || a.entry.id.localeCompare(b.entry.id));
  return {
    dated,
    undated: entries.filter((entry) => entry.temporal.precision === "unknown"),
  };
}

export function comparisonSourceIds(ids: string[], anchorId: string, available: ReadonlySet<string>) {
  return [...new Set(ids)].filter((id) => id !== anchorId && available.has(id))
    .slice(0, maxComparisonSources);
}
