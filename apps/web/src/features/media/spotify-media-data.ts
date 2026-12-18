import { loadLink } from "../../utils/link-cache";

export async function loadSpotifyMedia(kind: string, id: string, signal: AbortSignal) {
  if (!/^(album|playlist|episode|show|artist)$/.test(kind) || !/^[A-Za-z0-9]{22}$/.test(id))
    throw new Error("Mídia inválida");
  const href = `https://open.spotify.com/${kind}/${id}`;
  const metadata = await loadLink(href, signal).catch(() => undefined);
  return { kind, href, metadata };
}
