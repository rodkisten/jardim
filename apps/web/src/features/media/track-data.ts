import { readTrackHistory } from "./track-history";
import { musicDB } from "../../utils/music-insights-local";
import { buildHarmoniaCatalog } from "../../utils/harmonia-catalog";
import { loadLink } from "../../utils/link-cache";
import { fetchSpotifyTrack } from "../../utils/music-providers";
import { ambientSeed } from "../../utils/ambient-seed";

export async function loadTrack(id: string, signal: AbortSignal) {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) throw new Error("Faixa inválida");
  const href = `https://open.spotify.com/track/${id}`;
  const trackId = `spotify:track:${id}`;
  const [rows, features, metadata, spotify] = await Promise.all([
    readTrackHistory(id),
    musicDB.acousticFeatures.where("trackId").equals(trackId).toArray(),
    loadLink(href, signal).catch(() => undefined),
    fetchSpotifyTrack(id, signal).catch(() => undefined),
  ]);
  signal.throwIfAborted();
  const track = buildHarmoniaCatalog(rows, features)[0];
  const history = rows.filter((row) => row.source !== "reference")
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  const artwork = metadata?.imageAsset;
  const ambient = artwork ? `${artwork}?preset=ambient&seed=${ambientSeed(href)}` : undefined;
  if (typeof Image !== "undefined") {
    await Promise.all([artwork, ambient].filter(Boolean).map(async (src) => {
      const image = new Image();
      image.src = src!;
      await image.decode().catch(() => undefined);
    }));
  }
  return { href, track, history, artwork, ambient, metadata, spotify };
}
