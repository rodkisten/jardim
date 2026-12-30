import { culturalLibrary } from "../cultural-import/library";
import { musicDB, type LocalListening } from "../../utils/music-insights-local";
import { reconcileSpotifyPlayback } from "../../utils/music-reconciliation";
import { pullCulturalLibrary } from "../cultural-import/pull";
import { syncMusicHistory } from "../../utils/music-sync";

export async function readTrackHistory(id: string) {
  const trackId = "spotify:track:" + id;
  const [local, imported] = await Promise.all([
    musicDB.listening.where("trackId").equals(trackId).toArray(),
    culturalLibrary.plays.where("[provider+uri]").equals(["spotify", trackId]).filter(row => row.kind === "track").toArray(),
  ]);
  const rows: LocalListening[] = imported.map(row => ({
    id: "cultural:" + row.id, trackId, artistIds: [], provider: "spotify",
    source: "playback", title: row.title, artist: row.creator || "Spotify",
    album: row.album, occurredAt: row.timestamp, localDate: row.timestamp.slice(0, 10),
    playedMs: row.durationMs, timeBasis: "utc",
  }));
  const unique = new Map<string, LocalListening>();
  for (const row of reconcileSpotifyPlayback([...rows, ...local])) {
    if (row.source !== "playback") continue;
    const key = new Date(row.occurredAt).toISOString();
    const prior = unique.get(key);
    if (!prior || (prior.playedMs === undefined && row.playedMs !== undefined)) unique.set(key, row);
  }
  return [...unique.values()].sort((a,b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}

const refreshes = new Map<string, Promise<PromiseSettledResult<unknown>[]>>();
const completed = new Map<string, number>();
let recentSync: ReturnType<typeof syncMusicHistory> | undefined;
let recentCompletedAt = 0;

function refreshRecentSpotify() {
  if (recentSync) return recentSync;
  if (Date.now() - recentCompletedAt < 60_000) return Promise.resolve(undefined);
  recentSync = syncMusicHistory("spotify", "recent").then((result) => {
    if (result.complete) recentCompletedAt = Date.now();
    return result;
  }).finally(() => { recentSync = undefined; });
  return recentSync;
}

async function refreshImportedTrack(id: string) {
  if (Date.now() - (completed.get(id) ?? 0) < 60_000) return;
  await pullCulturalLibrary(() => true, id);
  if (completed.size >= 128) completed.delete(completed.keys().next().value!);
  completed.set(id, Date.now());
}
export function refreshTrackHistory(id: string) {
  const existing = refreshes.get(id);
  if (existing) return existing;
  const refresh = Promise.allSettled([
    refreshImportedTrack(id),
    refreshRecentSpotify(),
  ]).finally(() => { refreshes.delete(id); });
  refreshes.set(id, refresh);
  return refresh;
}
