import { z } from "zod";
export const Plan = z
  .object({
    supported: z.boolean(),
    artist: z.string().max(200).nullable(),
    track: z.string().max(200).nullable(),
    mood: z.string().max(100).nullable(),
    weather: z.string().max(100).nullable(),
    season: z.string().max(100).nullable(),
    moonSign: z.string().max(100).nullable(),
    maxBpm: z.number().positive().max(500).nullable(),
    from: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    to: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    group: z.enum(["track", "artist"]),
  })
  .strict();
export type QueryPlan = z.infer<typeof Plan>;
export type SavedQuery = {
  id: string;
  name: string;
  plan: QueryPlan;
  createdAt: string;
};
export const emptyPlan: QueryPlan = {
  supported: true,
  artist: null,
  track: null,
  mood: null,
  weather: null,
  season: null,
  moonSign: null,
  maxBpm: null,
  from: null,
  to: null,
  group: "track",
};
export const fields = [
  ["artist", "Artista"],
  ["track", "Música"],
  ["mood", "Humor"],
  ["weather", "Clima"],
  ["season", "Estação"],
  ["moonSign", "Lua"],
  ["from", "De"],
  ["to", "Até"],
] as const;
