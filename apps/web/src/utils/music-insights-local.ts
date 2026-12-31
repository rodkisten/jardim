import Dexie, { type Table } from "dexie";
import { z } from "zod";
import type { ListeningEvent } from "./insights";
import type { StoredAcousticFeature } from "./harmonia-features";
import type {
  AcousticQueueEntry,
  AcousticQueueState,
} from "./harmonia-enrichment-types";

export const listeningSchema = z.object({
  id: z.string().min(1).max(200),
  trackId: z.string().min(1).max(300),
  artistIds: z.array(z.string().min(1).max(300)).max(30),
  provider: z.enum(["spotify", "lastfm"]).optional(),
  playedMs: z.number().int().nonnegative().optional(),
  album: z.string().max(300).optional(),
  albumId: z
    .string()
    .regex(/^[A-Za-z0-9]{22}$/)
    .optional(),
  playbackContext: z
    .string()
    .regex(/^spotify:(album|playlist|show|artist):[A-Za-z0-9]{22}$/)
    .optional(),
  timezone: z.string().max(100).optional(),
  timeBasis: z.enum(["utc", "device"]).optional(),
  title: z.string().trim().min(1).max(300),
  artist: z.string().trim().min(1).max(300),
  occurredAt: z.string().datetime({ offset: true }),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source: z.enum(["playback", "manual", "reference"]),
  bpm: z.number().finite().positive().max(500).optional(),
  context: z
    .object({
      mood: z.string().max(100).optional(),
      weather: z.string().max(100).optional(),
      season: z.string().max(100).optional(),
      moonSign: z.string().max(100).optional(),
      hour: z.number().int().min(0).max(23).optional(),
    })
    .optional(),
});
export type LocalListening = ListeningEvent & {
  title: string;
  artist: string;
  provider?: "spotify" | "lastfm";
  playedMs?: number;
  album?: string;
  albumId?: string;
  playbackContext?: string;
  timezone?: string;
  timeBasis?: "utc" | "device";
};
export type MusicSyncCheckpoint = {
  provider: "spotify" | "lastfm";
  cursor?: string;
  complete: boolean;
  updatedAt: string;
  lastRecentAt?: string;
  backfillTo?: number;
  recentWatermark?: string;
  recentCursor?: string;
  recentNewest?: string;
};
class MusicDB extends Dexie {
  syncCheckpoints!: Table<MusicSyncCheckpoint, string>;
  listening!: Table<LocalListening, string>;
  acousticFeatures!: Table<StoredAcousticFeature, string>;
  acousticQueue!: Table<AcousticQueueEntry, string>;
  acousticQueueState!: Table<AcousticQueueState, string>;
  constructor() {
    super("jardim-insights-local");
    this.version(1).stores({
      listening: "id,trackId,localDate,occurredAt,*artistIds",
    });
    this.version(2).stores({
      listening: "id,trackId,localDate,occurredAt,*artistIds",
      syncCheckpoints: "provider",
    });
    this.version(3).stores({
      acousticFeatures: "id,trackId,dimension",
    });
    this.version(4).stores({
      acousticQueue: "trackId,state,[state+priority]",
      acousticQueueState: "id",
    });
  }
}
export const musicDB = new MusicDB();
export async function saveListening(event: LocalListening) {
  await musicDB.listening.put(listeningSchema.parse(event));
}
export async function importListening(raw: unknown) {
  const rows = z.array(listeningSchema).max(20000).parse(raw);
  await musicDB.transaction("rw", musicDB.listening, async () => {
    await musicDB.listening.bulkPut(rows);
  });
  return rows.length;
}
export function manualListening(
  title: string,
  artist: string,
  bpm?: number,
): LocalListening {
  const now = new Date(),
    localDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
  const key = (s: string) =>
    s.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
  return listeningSchema.parse({
    id: crypto.randomUUID(),
    trackId: JSON.stringify([key(artist), key(title)]),
    artistIds: [key(artist)],
    title,
    artist,
    bpm,
    occurredAt: now.toISOString(),
    localDate,
    source: "manual",
    timeBasis: "device",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    context: { hour: now.getHours() },
  });
}
