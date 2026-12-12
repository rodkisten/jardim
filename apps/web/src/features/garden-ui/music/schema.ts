import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const text = z.string().max(12000);
const count = z.number().int().nonnegative();
const score = z.number().min(0).max(1);
const https = z.url().refine((value) => new URL(value).protocol === "https:");
const common = { version: z.literal(1), id, title: text };
const rows = <T extends z.ZodType>(schema: T) => z.array(schema).max(100);
const track = z.object({
  id,
  title: text,
  artist: text,
  album: text.optional(),
  artwork: https.optional(),
  spotifyUrl: https.optional(),
});
const point = z.object({ label: text, value: z.number().finite() });
const mood = z.object({ id, label: text, energy: score, valence: score });

export const musicSchemas = [
  z.object({
    ...common,
    type: z.literal("music-track-card"),
    track,
    plays: count.optional(),
  }),
  z.object({
    ...common,
    type: z.literal("music-stats-grid"),
    metrics: rows(
      z.object({
        id,
        label: text,
        value: z.number().finite(),
        unit: text.optional(),
        change: z.number().finite().optional(),
      }),
    ).max(12),
  }),
  z.object({
    ...common,
    type: z.literal("listening-heatmap"),
    days: z.array(z.object({ date: z.iso.date(), plays: count })).max(366),
  }),
  z.object({
    ...common,
    type: z.literal("listening-history"),
    points: rows(point),
  }),
  z.object({
    ...common,
    type: z.literal("music-dna"),
    bpm: z.number().positive().optional(),
    key: text.optional(),
    features: rows(
      z.object({
        id,
        label: text,
        value: score.nullable(),
        provider: text.optional(),
      }),
    ).max(20),
  }),
  z.object({ ...common, type: z.literal("mood-scatter"), points: rows(mood) }),
  z.object({
    ...common,
    type: z.literal("mood-timeline"),
    points: rows(
      z.object({
        label: text,
        energy: score.nullable(),
        valence: score.nullable(),
      }),
    ),
  }),
  z.object({
    ...common,
    type: z.literal("music-relations"),
    relations: rows(
      z.object({
        id,
        label: text,
        kind: z.enum(["direct", "inferred"]),
        reason: text,
        confidence: score.optional(),
      }),
    ),
  }),
  z.object({
    ...common,
    type: z.literal("music-location-map"),
    locations: rows(
      z.object({
        id,
        label: text,
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        plays: count,
      }),
    ),
  }),
  z.object({
    ...common,
    type: z.literal("music-session-timeline"),
    sessions: rows(
      z.object({
        id,
        startedAt: z.iso.datetime({ offset: true }),
        label: text,
        plays: count,
        durationMs: count.optional(),
      }),
    ),
  }),
  z.object({
    ...common,
    type: z.literal("music-top-albums"),
    albums: rows(
      z.object({
        id,
        title: text,
        artist: text,
        artwork: https.optional(),
        plays: count,
      }),
    ),
  }),
  z
    .object({
      ...common,
      type: z.literal("music-enrichment-progress"),
      total: count,
      completed: count,
      pending: count,
      partial: count,
      failed: count,
    })
    .refine(
      (block) =>
        block.completed + block.pending + block.partial + block.failed ===
        block.total,
    ),
] as const;

export const MusicBlock = z.discriminatedUnion("type", musicSchemas);
export type MusicBlock = z.infer<typeof MusicBlock>;
export type MusicBlockOf<T extends MusicBlock["type"]> = Extract<
  MusicBlock,
  { type: T }
>;
