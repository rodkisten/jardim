export type CulturalPlay = {
  provider: "spotify" | "netflix";
  kind: "track" | "episode" | "audiobook" | "video";
  timestamp: string;
  durationMs: number;
  title: string;
  creator?: string;
  album?: string;
  uri?: string;
  profile?: string;
};

type Row = Record<string, unknown>;
const str = (v: unknown) =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

export function parseSpotifyPlay(value: unknown): CulturalPlay | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Row;
  const ts = str(row.ts);
  const duration = row.ms_played;
  if (
    !ts ||
    !Number.isFinite(Date.parse(ts)) ||
    typeof duration !== "number" ||
    !Number.isSafeInteger(duration) ||
    duration < 0
  )
    return null;
  const track = str(row.master_metadata_track_name);
  const episode = str(row.episode_name);
  const book = str(row.audiobook_title);
  const title = track ?? episode ?? str(row.audiobook_chapter_title) ?? book;
  if (!title) return null;
  return {
    provider: "spotify",
    kind: track ? "track" : episode ? "episode" : "audiobook",
    timestamp: new Date(ts).toISOString(),
    durationMs: duration,
    title,
    creator:
      str(row.master_metadata_album_artist_name) ?? str(row.episode_show_name),
    album: str(row.master_metadata_album_album_name) ?? book,
    uri:
      str(row.spotify_track_uri) ??
      str(row.spotify_episode_uri) ??
      str(row.audiobook_chapter_uri) ??
      str(row.audiobook_uri),
  };
}

export function parseNetflixPlay(row: Row): CulturalPlay | null {
  const profile = str(row["Profile Name"]);
  const title = str(row.Title);
  const start = str(row["Start Time"]);
  const duration = str(row.Duration);
  if (!profile || !title || !start || !duration) return null;
  const parts = /^(\d+):([0-5]\d):([0-5]\d)$/.exec(duration);
  if (!parts || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(start))
    return null;
  const timestamp = new Date(start.replace(" ", "T") + "Z");
  const durationMs =
    (Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3])) * 1000;
  if (
    !Number.isFinite(timestamp.getTime()) ||
    !Number.isSafeInteger(durationMs)
  )
    return null;
  return {
    provider: "netflix",
    kind: "video",
    timestamp: timestamp.toISOString(),
    durationMs,
    title,
    profile,
  };
}

export function isSpotifyHistory(path: string): boolean {
  return /(?:^|\/)Streaming_History_(?:Audio|Video)_[^/]+\.json$/i.test(path);
}

export function isNetflixHistory(path: string): boolean {
  return /(?:^|\/)CONTENT_INTERACTION\/ViewingActivity\.csv$/i.test(path);
}
