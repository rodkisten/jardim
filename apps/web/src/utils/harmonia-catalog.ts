import type { CulturalWork } from "./cultural-insights";
import type { LocalListening } from "./music-insights-local";
import {
  acousticDimensions,
  acousticFeatureSchema,
  acousticFeatureId,
  preferFeature,
  type AcousticDimension,
  type AcousticFeature,
} from "./harmonia-features";

export type HarmoniaTrack = {
  id: string;
  title: string;
  artist: string;
  album?: string;
  plays: number;
  playedMs: number;
  knownDuration: number;
  first: string;
  last: string;
  artists: string[];
  features: AcousticFeature[];
};

/** Imported plays remain authoritative; non-Spotify identity variants are never merged by text. */
export function buildHarmoniaCatalog(
  rows: readonly LocalListening[],
  observations: readonly AcousticFeature[],
  works: readonly CulturalWork[] = [],
) {
  const tracks = new Map<string, HarmoniaTrack>();
  const seen = new Set<string>();
  const legacyBpm = new Map<string, AcousticFeature>();
  for (const row of rows) {
    if (row.source === "reference" || seen.has(row.id)) continue;
    seen.add(row.id);
    let track = tracks.get(row.trackId);
    if (!track) {
      track = {
        id: row.trackId,
        title: row.title,
        artist: row.artist,
        album: row.album,
        plays: 0,
        playedMs: 0,
        knownDuration: 0,
        first: row.occurredAt,
        last: row.occurredAt,
        artists: [...row.artistIds],
        features: [],
      };
      tracks.set(track.id, track);
    }
    const time = Date.parse(row.occurredAt);
    if (time < Date.parse(track.first)) track.first = row.occurredAt;
    if (time > Date.parse(track.last)) {
      track.last = row.occurredAt;
      track.title = row.title;
      track.artist = row.artist;
      track.album = row.album ?? track.album;
      track.artists = [...row.artistIds];
    }
    track.plays++;
    if (row.playedMs !== undefined) {
      track.playedMs += row.playedMs;
      track.knownDuration++;
    }
    if (row.bpm !== undefined) {
      const candidate = acousticFeatureSchema.safeParse({
        trackId: row.trackId,
        dimension: "bpm",
        value: row.bpm,
        provider: "listening",
        method: "manual",
        model: "legacy-bpm-v1",
        observedAt: row.occurredAt,
      });
      const prior = legacyBpm.get(row.trackId);
      if (
        candidate.success &&
        (!prior || preferFeature(candidate.data, prior) < 0)
      ) {
        legacyBpm.set(row.trackId, candidate.data);
      }
    }
  }
  const all = new Map<string, AcousticFeature>();
  function add(feature: AcousticFeature) {
    if (!tracks.has(feature.trackId)) return;
    const id = acousticFeatureId(feature);
    const old = all.get(id);
    if (!old || preferFeature(feature, old) < 0) all.set(id, feature);
  }
  for (const feature of legacyBpm.values()) add(feature);
  for (const work of works) {
    if (work.identity.kind !== "track" || work.identity.provider !== "spotify")
      continue;
    const trackId = "spotify:track:" + work.identity.externalId;
    for (const [field, observation] of Object.entries(work.acoustic ?? {})) {
      if (!observation?.provenance) continue;
      const result = acousticFeatureSchema.safeParse({
        trackId,
        dimension: field === "tempo" ? "bpm" : field,
        value: observation.value,
        provider: observation.provenance.provider,
        observedAt: observation.provenance.retrievedAt,
        method: "catalog",
      });
      // Legacy catalog attributes do not have model versions. Display, but do not compare them.
      if (result.success) add(result.data);
    }
  }
  for (const observation of observations) {
    const validated = acousticFeatureSchema.safeParse(observation);
    if (validated.success) add(validated.data);
  }
  for (const feature of all.values())
    tracks.get(feature.trackId)?.features.push(feature);
  for (const track of tracks.values()) track.features.sort(preferFeature);
  return [...tracks.values()].sort(
    (a, b) => b.plays - a.plays || a.id.localeCompare(b.id),
  );
}

export function selectedFeature(
  track: HarmoniaTrack,
  dimension: AcousticDimension,
) {
  return track.features.find((row) => row.dimension === dimension);
}

export function acousticCoverage(tracks: readonly HarmoniaTrack[]) {
  const counts = Object.fromEntries(
    acousticDimensions.map((dimension) => [dimension, 0]),
  ) as Record<AcousticDimension, number>;
  let enriched = 0;
  for (const track of tracks) {
    const dimensions = new Set(
      track.features.map((feature) => feature.dimension),
    );
    if (dimensions.size) enriched++;
    for (const dimension of dimensions) counts[dimension]++;
  }
  return { total: tracks.length, enriched, counts };
}

export function filterHarmonia(
  tracks: readonly HarmoniaTrack[],
  options: {
    query?: string;
    minBpm?: number;
    maxBpm?: number;
    minEnergy?: number;
    coverage?: "known" | "missing";
  },
) {
  const fold = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
  const query = fold(options.query?.trim() ?? "");
  return tracks.filter((track) => {
    if (
      query &&
      !fold(
        [track.title, track.artist, track.album].filter(Boolean).join(" "),
      ).includes(query)
    )
      return false;
    if (options.coverage === "known" && !track.features.length) return false;
    if (options.coverage === "missing" && track.features.length) return false;
    const bpm = selectedFeature(track, "bpm")?.value;
    if (
      options.minBpm !== undefined &&
      (bpm === undefined || bpm < options.minBpm)
    )
      return false;
    if (
      options.maxBpm !== undefined &&
      (bpm === undefined || bpm > options.maxBpm)
    )
      return false;
    const energy = selectedFeature(track, "energy")?.value;
    if (
      options.minEnergy !== undefined &&
      (energy === undefined || energy < options.minEnergy)
    )
      return false;
    return true;
  });
}
