import type { LocalListening } from "../../utils/music-insights-local";

// A bounded sample of persisted playback rows; never counts manual/reference rows.
export const soundtrackLimit = 1000;

export function spotifyPlayback(row: LocalListening) {
  return row.provider === "spotify" && row.source === "playback";
}

export function summarizeSoundtrack(rows: LocalListening[]) {
  const eligible = rows.filter(spotifyPlayback);
  const sample = eligible.slice(0, soundtrackLimit);
  const seen = new Set<string>();
  const tracks = new Map<string, { trackId: string; title: string; artist: string; count: number }>();
  for (const row of sample) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const previous = tracks.get(row.trackId);
    tracks.set(row.trackId, {
      trackId: row.trackId,
      title: previous?.title ?? row.title,
      artist: previous?.artist ?? row.artist,
      count: (previous?.count ?? 0) + 1,
    });
  }
  return {
    truncated: eligible.length > soundtrackLimit,
    plays: seen.size,
    tracks: tracks.size,
    top: [...tracks.values()].sort((a, b) => b.count - a.count || a.trackId.localeCompare(b.trackId)).slice(0, 5),
    recent: [...sample].sort((a, b) => b.localDate.localeCompare(a.localDate) || b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id)).slice(0, 12),
  };
}

export function spotifyTrackUrl(trackId: string) {
  const match = /^spotify:track:([A-Za-z0-9]{22})$/.exec(trackId);
  return match ? "https://open.spotify.com/track/" + match[1] : undefined;
}
