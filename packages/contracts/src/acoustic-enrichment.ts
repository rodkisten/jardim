import { z } from "zod";

export const acousticDimensions = [
  "bpm",
  "energy",
  "danceability",
  "valence",
  "acousticness",
  "instrumentalness",
  "liveness",
  "speechiness",
  "key",
  "mode",
  "loudness",
] as const;
export type AcousticDimension = (typeof acousticDimensions)[number];

export function validAcousticValue(
  dimension: AcousticDimension,
  value: number,
) {
  if (!Number.isFinite(value)) return false;
  switch (dimension) {
    case "bpm":
      return value > 0 && value <= 500;
    case "key":
      return Number.isInteger(value) && value >= 0 && value <= 11;
    case "mode":
      return value === 0 || value === 1;
    case "loudness":
      return value >= -100 && value <= 10;
    default:
      return value >= 0 && value <= 1;
  }
}

export const ACOUSTIC_BATCH_SIZE = 10;
export const spotifyAcousticId = z.string().regex(/^[A-Za-z0-9]{22}$/);
export const acousticBatchRequest = z
  .object({
    ids: z
      .array(spotifyAcousticId)
      .min(1)
      .max(ACOUSTIC_BATCH_SIZE)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict();

const measurement = z
  .object({
    dimension: z.enum(acousticDimensions),
    value: z.number().finite(),
  })
  .strict()
  .refine((row) => validAcousticValue(row.dimension, row.value));

export const acousticBatchResponse = z.discriminatedUnion("status", [
  z
    .object({
      status: z.literal("ok"),
      observedAt: z.iso.datetime({ offset: true }),
      tracks: z
        .array(
          z
            .object({
              spotifyId: spotifyAcousticId,
              measurements: z
                .array(measurement)
                .min(1)
                .max(acousticDimensions.length)
                .refine(
                  (rows) =>
                    new Set(rows.map((row) => row.dimension)).size ===
                    rows.length,
                ),
            })
            .strict(),
        )
        .max(ACOUSTIC_BATCH_SIZE)
        .refine(
          (rows) =>
            new Set(rows.map((row) => row.spotifyId)).size === rows.length,
        ),
    })
    .strict(),
  z
    .object({
      status: z.literal("retry"),
      retryAt: z.number().int().nonnegative(),
    })
    .strict(),
  z.object({ status: z.literal("blocked") }).strict(),
]);
export type AcousticBatchResponse = z.infer<typeof acousticBatchResponse>;
