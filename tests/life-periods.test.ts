import { describe, expect, it } from "vitest";
import { allPeriods, entryPeriod, matchesPeriod, periodGroups, periodOptions } from "../apps/web/src/features/life/life-periods";
import type { LifeEntry } from "../apps/web/src/features/life/store";
import type { LifeTemporal } from "../apps/web/src/features/life/temporal";

function memory(id: string, temporal: LifeTemporal): LifeEntry {
  return { id, kind: "event", original: "Exemplo sintético", title: "", narrative: "", temporal, createdAt: 0, updatedAt: 0, contextIds: [] };
}
const unknown = memory("unknown", { precision: "unknown", value: "", end: "", approximate: false });
const year = memory("year", { precision: "year", value: "2015", end: "", approximate: true });
const day = memory("day", { precision: "day", value: "2015-06-12", end: "", approximate: false });
const range = memory("range", { precision: "range", value: "2009-12-31", end: "2010-01-02", approximate: false });
const entries = [day, year, range, unknown];

describe("LIFE temporal views", () => {
  it("does not invent dates or months", () => {
    expect(entryPeriod(unknown)).toEqual({ year: "", month: "", decade: "" });
    expect(entryPeriod(year)).toEqual({ year: "2015", month: "", decade: "2010" });
    expect(entries.filter((entry) => matchesPeriod(entry, { ...allPeriods, year: "2015", month: "06" })).map((entry) => entry.id)).toEqual(["day"]);
  });
  it("groups ranges by their recorded start and keeps undated entries separate", () => {
    expect(entryPeriod(range).decade).toBe("2000");
    expect(periodGroups(entries, "decade").map((group) => group.entries.length)).toEqual([2, 1, 1]);
    expect(periodOptions(entries, { ...allPeriods, decade: "2010" }).months).toEqual(["06"]);
  });
});
