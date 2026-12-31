import { describe, expect, it } from "vitest";
import { chronologicalEvidence, comparisonSourceIds, dateQuality, defaultInvestigationFilters, evidenceGaps, matchesInvestigationFilters, maxComparisonSources } from "../apps/web/src/features/life/life-investigation-workbench";
import type { LifeEntry } from "../apps/web/src/features/life/store";
import type { LifeTemporal } from "../apps/web/src/features/life/temporal";

function memory(id: string, temporal: LifeTemporal, contextIds: string[] = []): LifeEntry {
  return { id, kind: "event", title: "Sintético", narrative: "", original: "Registro fictício", contextIds, createdAt: 999, updatedAt: 999, temporal };
}

const exact = memory("a", { precision: "day", value: "2020-02-10", end: "", approximate: false }, ["known"]);
const period = memory("b", { precision: "range", value: "2019-12-30", end: "2020-02-12", approximate: false });
const approximate = memory("c", { precision: "month", value: "2020-03", end: "", approximate: true });
const unknown = memory("d", { precision: "unknown", value: "", end: "", approximate: false }, ["missing"]);

describe("LIFE investigação local", () => {
  it("preserves recorded precision and separates undated sources", () => {
    const result = chronologicalEvidence([unknown, approximate, exact, period]);
    expect(result.dated.map((item) => item.entry.id)).toEqual(["b", "a", "c"]);
    expect(result.undated.map((entry) => entry.id)).toEqual(["d"]);
    expect(dateQuality(approximate)).toBe("approximate");
    expect(dateQuality(period)).toBe("period");
    expect(evidenceGaps(unknown, new Set(["known"]))).toEqual({ quality: "unknown", linked: 0, unavailable: 1 });
  });

  it("matches overlapping registered intervals without assigning dates to unknown sources", () => {
    const filters = { ...defaultInvestigationFilters, from: "2020-02-01", to: "2020-02-02" };
    expect(matchesInvestigationFilters(period, filters)).toBe(true);
    expect(matchesInvestigationFilters(exact, filters)).toBe(false);
    expect(matchesInvestigationFilters(unknown, filters)).toBe(false);
    expect(matchesInvestigationFilters(period, { ...filters, from: "2020-03-01" })).toBe(false);
  });

  it("honors explicit context and clue filters without inferring facts", () => {
    expect(matchesInvestigationFilters(exact, { ...defaultInvestigationFilters, contextId: "known", relation: "shared" }, { shared: 1, period: false })).toBe(true);
    expect(matchesInvestigationFilters(exact, { ...defaultInvestigationFilters, relation: "overlap" }, { shared: 1, period: false })).toBe(false);
    expect(matchesInvestigationFilters(unknown, { ...defaultInvestigationFilters, quality: "unknown", relation: "unrelated" })).toBe(true);
  });

  it("bounds comparison sources and excludes duplicates, the anchor and missing records", () => {
    const available = new Set(["a", ...Array.from({ length: 20 }, (_, index) => String(index))]);
    expect(comparisonSourceIds(["a", "missing", "0", "0", ...available], "a", available)).toEqual(Array.from({ length: maxComparisonSources }, (_, index) => String(index)));
  });
});
