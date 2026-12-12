import { describe, expect, it } from "vitest";
import { GardenBlock } from "../schema";
import { musicFixtures } from "./fixtures";
import { MusicBlock } from "./schema";

describe("music widget contracts", () => {
  it("covers all twelve distinct widget types", () => {
    expect(new Set(musicFixtures.map((fixture) => fixture.type)).size).toBe(12);
  });

  for (const fixture of musicFixtures) {
    it("accepts " + fixture.type + " in both registries", () => {
      expect(MusicBlock.safeParse(fixture).success).toBe(true);
      expect(GardenBlock.safeParse(fixture).success).toBe(true);
    });
  }

  it("rejects inconsistent enrichment totals", () => {
    const fixture = musicFixtures.find(
      (item) => item.type === "music-enrichment-progress",
    );
    expect(MusicBlock.safeParse({ ...fixture, total: 0 }).success).toBe(false);
  });

  it("rejects out-of-range mood scores", () => {
    const fixture = musicFixtures.find((item) => item.type === "mood-scatter");
    expect(
      MusicBlock.safeParse({
        ...fixture,
        points: [{ id: "bad", label: "Bad", energy: 2, valence: 0 }],
      }).success,
    ).toBe(false);
  });

  it("rejects invalid latitude", () => {
    const fixture = musicFixtures.find(
      (item) => item.type === "music-location-map",
    );
    expect(
      MusicBlock.safeParse({
        ...fixture,
        locations: [
          { id: "bad", label: "Bad", latitude: 91, longitude: 0, plays: 1 },
        ],
      }).success,
    ).toBe(false);
  });

  it("preserves legacy music blocks", () => {
    expect(
      GardenBlock.safeParse({
        version: 1,
        id: "legacy",
        type: "music",
        title: "Track",
        artist: "Artist",
        url: "https://open.spotify.com/",
      }).success,
    ).toBe(true);
  });
});
