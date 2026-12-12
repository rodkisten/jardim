import {
  acousticDimensions,
  type AcousticDimension,
  type AcousticFeature,
} from "./harmonia-features";
import type { HarmoniaTrack } from "./harmonia-catalog";

type Evidence = {
  dimension: AcousticDimension;
  left: number;
  right: number;
  provider: string;
  model: string;
  similarity: number;
};

function comparableKey(feature: AcousticFeature) {
  return (
    feature.model &&
    JSON.stringify([
      feature.dimension,
      feature.provider,
      feature.model,
      feature.method,
    ])
  );
}

function pairSimilarity(
  dimension: AcousticDimension,
  left: number,
  right: number,
) {
  // BPM uses a relative distance. Normalized descriptors use absolute distance.
  return dimension === "bpm"
    ? 1 - Math.abs(left - right) / Math.max(left, right)
    : 1 - Math.abs(left - right);
}

export function acousticSimilarity(left: HarmoniaTrack, right: HarmoniaTrack) {
  const lookup = new Map<string, AcousticFeature>();
  for (const feature of right.features) {
    const key = comparableKey(feature);
    if (key && !lookup.has(key)) lookup.set(key, feature);
  }
  const pairs = new Map<
    AcousticDimension,
    { left: AcousticFeature; right: AcousticFeature; id: string }
  >();
  for (const feature of left.features) {
    // Tonal and loudness descriptors are shown in the profile, but not scored.
    if (
      feature.dimension === "key" ||
      feature.dimension === "mode" ||
      feature.dimension === "loudness"
    )
      continue;
    const id = comparableKey(feature);
    const other = id ? lookup.get(id) : undefined;
    if (!other || !id || !feature.model) continue;
    const pair = { left: feature, right: other, id };
    const prior = pairs.get(feature.dimension);
    // Selection must be symmetric: choose the latest common observation pair,
    // after explicit manual precedence, with a deterministic tie-breaker.
    const rank = (value: typeof pair) =>
      Math.min(
        Date.parse(value.left.observedAt),
        Date.parse(value.right.observedAt),
      );
    const manual = (value: typeof pair) =>
      Number(value.left.provider === "manual");
    if (
      !prior ||
      manual(pair) > manual(prior) ||
      (manual(pair) === manual(prior) &&
        (rank(pair) > rank(prior) ||
          (rank(pair) === rank(prior) && pair.id.localeCompare(prior.id) < 0)))
    ) {
      pairs.set(feature.dimension, pair);
    }
  }
  const evidence: Evidence[] = acousticDimensions.flatMap((dimension) => {
    const pair = pairs.get(dimension);
    if (!pair?.left.model) return [];
    return [
      {
        dimension,
        left: pair.left.value,
        right: pair.right.value,
        provider: pair.left.provider,
        model: pair.left.model,
        similarity: pairSimilarity(
          dimension,
          pair.left.value,
          pair.right.value,
        ),
      },
    ];
  });
  const score =
    evidence.length >= 3
      ? evidence.reduce((sum, item) => sum + item.similarity, 0) /
        evidence.length
      : null;
  return { score, evidence, dimensions: acousticDimensions.length - 3 };
}

export function acousticNeighbors(
  anchor: HarmoniaTrack,
  tracks: readonly HarmoniaTrack[],
  limit = 8,
) {
  return tracks
    .filter((track) => track.id !== anchor.id)
    .flatMap((track) => {
      const match = acousticSimilarity(anchor, track);
      return match.score === null
        ? []
        : [{ track, score: match.score, evidence: match.evidence }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.evidence.length - a.evidence.length ||
        b.track.plays - a.track.plays ||
        a.track.id.localeCompare(b.track.id),
    )
    .slice(0, limit);
}
