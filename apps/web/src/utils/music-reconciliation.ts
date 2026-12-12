import { musicDB, type LocalListening } from "./music-insights-local";

export function spotifyPlaybackKey(row: LocalListening): string | undefined {
  if (
    row.provider !== "spotify" ||
    row.source !== "playback" ||
    !/^spotify:track:[A-Za-z0-9]{22}$/.test(row.trackId)
  )
    return;
  return JSON.stringify([row.trackId, new Date(row.occurredAt).toISOString()]);
}

export function reconcileSpotifyPlayback(
  rows: LocalListening[],
): LocalListening[] {
  const exports = new Set(
    rows
      .filter((row) => !row.id.startsWith("spotify:api:"))
      .map(spotifyPlaybackKey)
      .filter(Boolean),
  );
  return rows.filter((row) => {
    const key = spotifyPlaybackKey(row);
    return !row.id.startsWith("spotify:api:") || !key || !exports.has(key);
  });
}

// Keep original records intact. Exact identity matching is intentionally conservative.
export async function ingestMusicRows(rows: LocalListening[]) {
  let added = 0,
    duplicates = 0;
  await musicDB.transaction("rw", musicDB.listening, async () => {
    for (const row of rows) {
      if (await musicDB.listening.get(row.id)) {
        duplicates++;
        continue;
      }
      const key = spotifyPlaybackKey(row);
      if (key && row.id.startsWith("spotify:api:")) {
        const matches = await musicDB.listening
          .where("occurredAt")
          .equals(row.occurredAt)
          .toArray();
        if (
          matches.some(
            (existing) =>
              !existing.id.startsWith("spotify:api:") &&
              spotifyPlaybackKey(existing) === key,
          )
        ) {
          duplicates++;
          continue;
        }
      }
      await musicDB.listening.add(row);
      added++;
    }
  });
  return { added, duplicates };
}
