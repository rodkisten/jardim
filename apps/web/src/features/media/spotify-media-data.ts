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
  const [metadata, album] = await Promise.all([
    loadLink(href, signal).catch(() => undefined),
    kind === "album"
      ? fetchSpotifyAlbum(id, signal).catch(() => undefined)
      : undefined,
  ]);
  signal.throwIfAborted();
  return { kind, href, metadata, album };
}
