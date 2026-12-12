import { musicDB } from "./music-insights-local";
import { acousticFeatureId, acousticImportSchema } from "./harmonia-features";

/** Validate the entire batch before writing; never infer identity from title/artist. */
export async function ingestAcousticFeatures(raw: unknown) {
  const { features } = acousticImportSchema.parse(raw);
  const result = { stored: 0, unchanged: 0, unknown: 0, conflicts: 0 };
  await musicDB.transaction(
    "rw",
    [musicDB.listening, musicDB.acousticFeatures],
    async () => {
      const known = new Set<string>();
      for (const trackId of new Set(features.map((row) => row.trackId))) {
        if (
          await musicDB.listening
            .where("trackId")
            .equals(trackId)
            .and((row) => row.source !== "reference")
            .first()
        )
          known.add(trackId);
      }
      const ids = features.map(acousticFeatureId);
      const existing = await musicDB.acousticFeatures.bulkGet(ids);
      const current = new Map(
        existing.flatMap((row) => (row ? [[row.id, row] as const] : [])),
      );
      const pending = new Map<
        (typeof ids)[number],
        NonNullable<(typeof existing)[number]>
      >();
      for (const [index, row] of features.entries()) {
        if (!known.has(row.trackId)) {
          result.unknown++;
          continue;
        }
        const id = ids[index];
        const prior = current.get(id);
        if (prior) {
          const delta =
            Date.parse(row.observedAt) - Date.parse(prior.observedAt);
          if (delta < 0 || (delta === 0 && row.value === prior.value)) {
            result.unchanged++;
            continue;
          }
          if (delta === 0) {
            result.conflicts++;
            continue;
          }
        }
        const next = { ...row, id };
        pending.set(id, next);
        current.set(id, next);
      }
      await musicDB.acousticFeatures.bulkPut([...pending.values()]);
      result.stored = pending.size;
    },
  );
  return result;
}
