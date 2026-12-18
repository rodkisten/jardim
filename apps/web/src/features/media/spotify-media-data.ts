import { z } from "zod";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { loadLink } from "../../utils/link-cache";

const identity = z.string().regex(/^[A-Za-z0-9]{22}$/);
const artist = z.object({ id: identity, name: z.string() });
const albumSchema = z.object({
  id: identity,
  name: z.string(),
  artists: z.array(artist),
  release_date: z.string(),
  album_type: z.string(),
  total_tracks: z.number().int().nonnegative(),
  label: z.string().optional(),
  images: z.array(z.object({ url: z.string().url() })),
  tracks: z.array(z.object({
    id: identity,
    name: z.string(),
    duration_ms: z.number().nonnegative(),
    track_number: z.number().int().positive(),
    disc_number: z.number().int().positive(),
    artists: z.array(artist),
  })),
  complete: z.boolean(),
});

const artistDetailSchema = artist.extend({
  genres: z.array(z.string()).optional(),
  images: z.array(z.object({ url: z.string().url() })),
  releases: z.array(albumSchema.pick({
    id: true, name: true, album_type: true, release_date: true,
    total_tracks: true, images: true,
  })),
  complete: z.boolean(),
});

export type SpotifyArtist = z.infer<typeof artistDetailSchema>;

async function fetchSpotifyArtist(id: string, signal: AbortSignal) {
  identity.parse(id);
  const response = await fetchProtocol("/v2/spotify/artist?id=" + id, { signal });
  if (!response.ok) throw Error("Artista indisponível");
  const detail = artistDetailSchema.parse(await response.json());
  if (detail.id !== id) throw Error("Spotify identity mismatch");
  return detail;
}

export type SpotifyAlbum = z.infer<typeof albumSchema>;

export async function fetchSpotifyAlbum(id: string, signal: AbortSignal) {
  identity.parse(id);
  const response = await fetchProtocol("/v2/spotify/album?id=" + id, { signal });
  if (!response.ok) throw Error("Metadados do álbum indisponíveis");
  const album = albumSchema.parse(await response.json());
  if (album.id !== id) throw Error("Spotify identity mismatch");
  return album;
}

export async function loadSpotifyMedia(
  kind: string,
  id: string,
  signal: AbortSignal,
) {
  if (!/^(album|playlist|episode|show|artist)$/.test(kind) || !identity.safeParse(id).success)
    throw new Error("Mídia inválida");
  const href = `https://open.spotify.com/${kind}/${id}`;
  const [metadata, album, artistDetail] = await Promise.all([
    loadLink(href, signal).catch(() => undefined),
    kind === "album"
      ? fetchSpotifyAlbum(id, signal).catch(() => undefined)
      : undefined,
    kind === "artist"
      ? fetchSpotifyArtist(id, signal).catch(() => undefined)
      : undefined,
  ]);
  signal.throwIfAborted();
  return { kind, href, metadata, album, artistDetail };
}
