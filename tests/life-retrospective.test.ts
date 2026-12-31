import { describe, expect, it } from "vitest";
import { anniversaryMemories, memoryConnections, retrospectivePeriod } from "../apps/web/src/features/life/life-retrospective";
import { adjacentPeriods, allPeriods } from "../apps/web/src/features/life/life-periods";
import { summarizeSoundtrack, spotifyTrackUrl, soundtrackLimit } from "../apps/web/src/features/life/life-soundtrack";
import type { LifeEntry } from "../apps/web/src/features/life/store";
import type { LifeTemporal } from "../apps/web/src/features/life/temporal";
import type { LocalListening } from "../apps/web/src/utils/music-insights-local";

function memory(id: string, precision: LifeTemporal["precision"], value: string, contextIds: string[] = [], end = "", approximate = false): LifeEntry {
  return { id, kind: "event", title: "", original: "Exemplo sintético", narrative: "", contextIds, createdAt: 0, updatedAt: 0, temporal: { precision, value, end, approximate } };
}
const exact = memory("exact", "day", "2015-12-31", ["chapter"]);
const year = memory("year", "year", "2015");
const range = memory("range", "range", "2015-12-30", ["chapter"], "2016-01-02");
const approximate = memory("approx", "day", "2014-12-31", [], "", true);
const undated = memory("unknown", "unknown", "", ["chapter"]);
const entries = [exact, year, range, approximate, undated];

describe("LIFE retrospectivas locais", () => {
  it("groups by recorded start and does not invent months", () => {
    expect(retrospectivePeriod(entries, "2015", "").map((row) => row.id)).toEqual(["year"]);
    expect(retrospectivePeriod(entries, "2016", "01")).toEqual([]);
    expect(retrospectivePeriod(entries, "2015", "12").map((row) => row.id)).toEqual(["exact", "range"]);
    expect(anniversaryMemories(entries, "2026-12-31").map((row) => row.id)).toEqual(["exact"]);
  });
  it("distinguishes explicit shared contexts from temporal overlap", () => {
    const matches = memoryConnections(exact, entries, new Set(["chapter"]));
    expect(matches[0]).toMatchObject({ entry: range, shared: 1, period: true });
    expect(matches.find((row) => row.entry.id === "unknown")).toMatchObject({ shared: 1, period: false });
    expect(memoryConnections(exact, entries, new Set()).some((row) => row.entry.id === "unknown")).toBe(false);
  });
  it("steps between available periods without inventing dates", () => {
    expect(adjacentPeriods(entries, { ...allPeriods, year: "2015", month: "12" }).older).toEqual({ ...allPeriods, year: "2014", month: "12" });
  });
});

describe("LIFE soundtrack samples", () => {
  const row: LocalListening = { id: "play", trackId: "synthetic", artistIds: [], title: "Faixa sintética", artist: "Artista sintético", occurredAt: "2020-01-01T00:00:00Z", localDate: "2020-01-01", provider: "spotify", source: "playback" };
  it("excludes references and manual entries and bounds the sample", () => {
    const rows = Array.from({ length: soundtrackLimit + 1 }, (_, i) => ({ ...row, id: String(i) }));
    expect(summarizeSoundtrack([{ ...row, source: "manual" }, ...rows])).toMatchObject({ truncated: true, plays: soundtrackLimit, tracks: 1 });
    expect(spotifyTrackUrl("synthetic")).toBeUndefined();
  });
});
