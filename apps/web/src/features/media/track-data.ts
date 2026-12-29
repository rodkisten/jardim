import { readTrackHistory } from "./track-history";
import { musicDB } from "../../utils/music-insights-local";
import { buildHarmoniaCatalog } from "../../utils/harmonia-catalog";
import { measureAsync } from "../../app/observability/performance";

export async function loadTrack(id: string, signal: AbortSignal) {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) throw new Error("Faixa inválida");
  const href = `https://open.spotify.com/track/${id}`;
  const trackId = `spotify:track:${id}`;
  const [rows, features] = await measureAsync("spotify.track.local", () => Promise.all([
    readTrackHistory(id),
    musicDB.acousticFeatures.where("trackId").equals(trackId).toArray(),
  ]));
  signal.throwIfAborted();
  const track = buildHarmoniaCatalog(rows, features)[0];
  const history = rows.filter((row) => row.source !== "reference")
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  return { href, track, history };
}
