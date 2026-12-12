import { describe, expect, it } from "vitest";
import {
  acousticFeatureSchema,
  type AcousticFeature,
} from "../apps/web/src/utils/harmonia-features";
import {
  acousticCoverage,
  buildHarmoniaCatalog,
  filterHarmonia,
  selectedFeature,
} from "../apps/web/src/utils/harmonia-catalog";
import {
  acousticNeighbors,
  acousticSimilarity,
} from "../apps/web/src/utils/harmonia-similarity";
import type { LocalListening } from "../apps/web/src/utils/music-insights-local";

const first = "2026-01-01T12:00:00.000Z";
const last = "2026-01-02T12:00:00.000Z";
const a = "spotify:track:1234567890123456789012";
const b = "spotify:track:2234567890123456789012";
const play = (
  trackId = a,
  patch: Partial<LocalListening> = {},
): LocalListening => ({
  id: "play-" + trackId,
  trackId,
  source: "playback",
  provider: "spotify",
  artistIds: ["artist"],
  title: "Canção",
  artist: "Artista",
  occurredAt: first,
  localDate: "2026-01-01",
  ...patch,
});
const feature = (
  trackId: string,
  dimension: AcousticFeature["dimension"],
  value: number,
  patch: Partial<AcousticFeature> = {},
): AcousticFeature => ({
  trackId,
  dimension,
  value,
  provider: "example",
  model: "v1",
  method: "analysis",
  observedAt: first,
  ...patch,
});

describe("Harmonia catalog", () => {
  it("preserves identities, distinct plays, historical duration, and excludes references", () => {
    const rows = [
      play(),
      play(),
      play(a, { id: "two", occurredAt: last, playedMs: 1200 }),
      play(b),
      play("reference", { source: "reference" }),
    ];
    const tracks = buildHarmoniaCatalog(rows, []);
    expect(tracks.map((track) => track.id)).toEqual([a, b]);
    expect(tracks[0]).toMatchObject({
      plays: 2,
      playedMs: 1200,
      knownDuration: 1,
      first,
      last,
    });
    expect(tracks[1].knownDuration).toBe(0);
  });

  it("reuses legacy BPM and exact Spotify cultural metadata without inventing a model", () => {
    const tracks = buildHarmoniaCatalog(
      [play(a, { bpm: 104 }), play(b)],
      [],
      [
        {
          identity: {
            kind: "track",
            provider: "spotify",
            externalId: a.split(":")[2],
          },
          acoustic: {
            valence: {
              value: 0,
              provenance: { provider: "legacy", retrievedAt: first },
            },
          },
        },
      ],
    );
    expect(selectedFeature(tracks[0], "bpm")?.value).toBe(104);
    expect(selectedFeature(tracks[0], "valence")).toMatchObject({
      value: 0,
      provider: "legacy",
    });
    expect(selectedFeature(tracks[0], "valence")?.model).toBeUndefined();
    expect(acousticCoverage(tracks)).toMatchObject({
      total: 2,
      enriched: 1,
      counts: { bpm: 1, valence: 1, energy: 0 },
    });
  });

  it("retains differing source observations and prefers explicit manual data", () => {
    const tracks = buildHarmoniaCatalog(
      [play(a, { bpm: 120 })],
      [
        feature(a, "bpm", 130),
        feature(a, "bpm", 100, {
          provider: "manual",
          model: "manual-v1",
          method: "manual",
        }),
        feature("unmatched", "bpm", 200),
      ],
    );
    expect(tracks[0].features).toHaveLength(3);
    expect(selectedFeature(tracks[0], "bpm")?.value).toBe(100);
    expect(
      filterHarmonia(tracks, { query: "cancao", minBpm: 100, maxBpm: 101 }),
    ).toEqual(tracks);
    expect(filterHarmonia(tracks, { minEnergy: 0 })).toEqual([]);
    expect(filterHarmonia(tracks, { coverage: "missing" })).toEqual([]);
  });

  it("does not mistake unknown attributes for zero", () => {
    const tracks = buildHarmoniaCatalog(
      [play(a), play(b)],
      [feature(a, "energy", 0)],
    );
    expect(filterHarmonia(tracks, { minEnergy: 0 }).map((t) => t.id)).toEqual([
      a,
    ]);
    expect(
      filterHarmonia(tracks, { coverage: "missing" }).map((t) => t.id),
    ).toEqual([b]);
  });
});

describe("Harmonia similarity", () => {
  it("requires three comparable attributes and reports numerical evidence", () => {
    const attributes = [
      feature(a, "energy", 0.8),
      feature(a, "valence", 0.2),
      feature(a, "bpm", 100),
      feature(b, "energy", 0.6),
      feature(b, "valence", 0.2),
      feature(b, "bpm", 125),
    ];
    const tracks = buildHarmoniaCatalog([play(a), play(b)], attributes);
    const result = acousticSimilarity(tracks[0], tracks[1]);
    expect(result.score).toBeCloseTo((0.8 + 1 + 0.8) / 3);
    expect(result.evidence).toHaveLength(3);
    expect(
      acousticNeighbors(tracks[0], tracks).map((row) => row.track.id),
    ).toEqual([b]);
  });

  it("rejects mismatched models, providers, unknown models and insufficient coverage", () => {
    const attrs = ["energy", "valence", "danceability"] as const;
    const tracks = buildHarmoniaCatalog(
      [play(a), play(b)],
      attrs.flatMap((dimension) => [
        feature(a, dimension, 0.4),
        feature(b, dimension, 0.4, { model: "v2" }),
        feature(b, dimension, 0.4, { provider: "different" }),
        feature(b, dimension, 0.4, { model: undefined }),
      ]),
    );
    expect(acousticSimilarity(tracks[0], tracks[1]).score).toBeNull();
    expect(acousticNeighbors(tracks[0], tracks)).toEqual([]);
  });

  it("selects shared sources symmetrically when their observation times differ", () => {
    const dimensions = ["energy", "valence", "danceability"] as const;
    const attributes = dimensions.flatMap((dimension) => [
      feature(a, dimension, 0.9, { provider: "a", observedAt: last }),
      feature(b, dimension, 0.1, { provider: "a" }),
      feature(a, dimension, 0.4, { provider: "b" }),
      feature(b, dimension, 0.4, { provider: "b", observedAt: last }),
    ]);
    const [left, right] = buildHarmoniaCatalog([play(a), play(b)], attributes);
    const forward = acousticSimilarity(left, right);
    const backward = acousticSimilarity(right, left);
    expect(forward.score).toBeCloseTo(backward.score!);
    expect(forward.evidence.map((item) => item.provider)).toEqual(
      backward.evidence.map((item) => item.provider),
    );
  });

  it("validates ranges, model provenance and malformed observations", () => {
    for (const [dimension, value] of [
      ["energy", -1],
      ["bpm", 0],
      ["mode", 0.5],
      ["key", 12],
      ["loudness", 11],
    ] as const) {
      expect(
        acousticFeatureSchema.safeParse(feature(a, dimension, value)).success,
      ).toBe(false);
    }
    expect(
      acousticFeatureSchema.safeParse(feature(a, "valence", 0)).success,
    ).toBe(true);
    expect(
      acousticFeatureSchema.safeParse({
        ...feature(a, "energy", 0.7),
        privateNote: "not allowed",
      }).success,
    ).toBe(false);
  });
});
