import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { musicDB } from "../../../utils/music-insights-local";
import { filterListening } from "../../../utils/insights";
export function useListeningSummary() {
  const rows = useLiveQuery(() => musicDB.listening.toArray(), []);
  const summary = useMemo(() => {
    const events = filterListening(rows ?? []);
    const tracks = new Map<string, { name: string; count: number }>(),
      artists = new Map<string, { name: string; count: number }>(),
      days = new Map<string, number>();
    let ms = 0,
      known = 0;
    for (const row of rows ?? []) {
      if (row.source === "reference") continue;
      const t = tracks.get(row.trackId);
      tracks.set(row.trackId, {
        name: row.title + " · " + row.artist,
        count: (t?.count ?? 0) + 1,
      });
      for (const id of new Set(row.artistIds)) {
        artists.set(id, {
          name: row.artist,
          count: (artists.get(id)?.count ?? 0) + 1,
        });
      }
      days.set(row.localDate, (days.get(row.localDate) ?? 0) + 1);
      if (row.playedMs !== undefined) {
        ms += row.playedMs;
        known++;
      }
    }
    const rank = (map: Map<string, { name: string; count: number }>) =>
      [...map.entries()]
        .sort(
          (a, b) =>
            b[1].count - a[1].count || a[1].name.localeCompare(b[1].name),
        )
        .slice(0, 10);
    return {
      total: events.length,
      tracks: tracks.size,
      artists: artists.size,
      ms,
      known,
      topTracks: rank(tracks),
      topArtists: rank(artists),
      days: [...days.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .slice(0, 30)
        .reverse(),
    };
  }, [rows]);
  return { rows, summary };
}
