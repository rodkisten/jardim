import { musicDB } from "./music-insights-local";

const trackUri = /^spotify:track:[A-Za-z0-9]{22}$/;
const albumUri = /^(?:spotify:album:)?([A-Za-z0-9]{22})$/;

/** Only share covers when a verified track-to-album identity exists.
 * Names, artists and release titles alone are not unique identifiers.
 */
export function knownSpotifyAlbums(rows: readonly { trackId: string; albumId?: string }[]) {
  const albums = new Map<string, Set<string>>();
  for (const row of rows) {
    const id = albumUri.exec(row.albumId ?? "")?.[1];
    if (!trackUri.test(row.trackId) || !id) continue;
    const candidates = albums.get(row.trackId) ?? new Set<string>();
    candidates.add(id);
    albums.set(row.trackId, candidates);
  }
  return new Map([...albums].flatMap(([track, ids]) =>
    ids.size === 1 ? [[track, [...ids][0]!] as const] : [],
  ));
}

export async function readSpotifyAlbumHints(uris: readonly (string | undefined)[]) {
  const tracks = [...new Set(uris.filter((uri): uri is string => !!uri && trackUri.test(uri)))];
  if (!tracks.length) return new Map<string, string>();
  try {
    const rows = await musicDB.listening.where("trackId").anyOf(tracks).toArray();
    return knownSpotifyAlbums(rows);
  } catch {
    return new Map<string, string>();
  }
}

export function spotifyAlbumArtworkHref(albumId?: string) {
  const id = albumUri.exec(albumId ?? "")?.[1];
  return id ? "https://open.spotify.com/album/" + id : undefined;
}
