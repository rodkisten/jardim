import { z } from "zod";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { ProviderRetry, type CulturalProvider } from "./cultural-enrichment";
import {
  normalizeISRC,
  findRecordingsByISRC,
  recordingIdentityPatch,
} from "./music-identity";

const trackSchema = z.object({
  id: z.string(),
  name: z.string(),
  duration_ms: z.number().nonnegative(),
  explicit: z.boolean().optional(),
  artists: z.array(z.object({ id: z.string(), name: z.string() })),
  album: z.object({
    id: z.string(),
    name: z.string(),
    release_date: z.string().optional(),
  }),
  external_ids: z.object({ isrc: z.string().optional() }).optional(),
});

export async function fetchSpotifyTrack(id: string, signal: AbortSignal) {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) throw Error("Invalid Spotify ID");
  const response = await fetchProtocol("/v2/spotify/track?id=" + id, {
    signal,
  });
  if (response.status === 429 || response.status === 503)
    throw new ProviderRetry(Math.max(1, Math.min(86400, Number(response.headers.get("Retry-After")) || 60)) * 1000);
  if (!response.ok) throw Error("Spotify metadata unavailable");
  const track = trackSchema.parse(await response.json());
  if (track.id !== id) throw Error("Spotify identity mismatch");
  return track;
}

export const spotifyProvider: CulturalProvider = {
  id: "spotify",
  supports: (work) =>
    work.identity.provider === "spotify" && work.identity.kind === "track",
  async enrich(work, signal) {
    const id = work.identity.externalId;
    const track = await fetchSpotifyTrack(id, signal);
    const provenance = {
      provider: "spotify",
      retrievedAt: new Date().toISOString(),
      sourceUrl: "https://open.spotify.com/track/" + id,
    };
    const isrc = normalizeISRC(track.external_ids?.isrc ?? "");
    return {
      title: { value: track.name, provenance },
      durationMs: { value: track.duration_ms, provenance },
      artists: { value: track.artists, provenance },
      album: { value: track.album, provenance },
      ...(track.explicit === undefined
        ? {}
        : { explicit: { value: track.explicit, provenance } }),
      ...(isrc ? { identifiers: { isrc } } : {}),
    };
  },
};

export const musicBrainzProvider: CulturalProvider = {
  id: "musicbrainz",
  supports: (work) =>
    work.identity.kind === "track" &&
    !!normalizeISRC(work.identifiers?.isrc ?? ""),
  async enrich(work, signal) {
    return recordingIdentityPatch(
      work,
      await findRecordingsByISRC(work.identifiers!.isrc!, signal),
    );
  },
};

import { listeningSchema, type LocalListening } from "./music-insights-local";
import { ingestMusicRows } from "./music-reconciliation";

export const musicProviders = {
  spotify: { history: true, metadata: true, acoustic: "restricted" },
  lastfm: { history: true, metadata: true, acoustic: false },
  musicbrainz: { history: false, metadata: true, acoustic: false },
  essentia: { history: false, metadata: false, acoustic: "local-audio" },
} as const;

const spotifyPage = z.object({
  items: z
    .array(
      z.object({
        played_at: z.string().datetime({ offset: true }),
        context: z.object({ uri: z.string().optional() }).nullish(),
        track: z.object({
          id: z.string().min(1),
          name: z.string(),
          artists: z.array(z.object({ name: z.string() })).min(1),
          album: z
            .object({ name: z.string(), id: z.string().optional() })
            .optional(),
        }),
      }),
    )
    .max(50),
});
const lastfmPage = z.object({
  recenttracks: z.object({
    track: z
      .array(
        z.object({
          name: z.string(),
          artist: z.object({ "#text": z.string() }),
          album: z.object({ "#text": z.string() }).optional(),
          date: z.object({ uts: z.string().regex(/^\d+$/) }).optional(),
        }),
      )
      .max(201),
  }),
});
const normalize = (s: string) =>
  s.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
async function stableId(provider: string, timestamp: string, track: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify([provider, timestamp, track])),
  );
  return (
    provider +
    ":api:" +
    Array.from(new Uint8Array(bytes), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("")
  );
}
async function event(
  provider: "spotify" | "lastfm",
  occurredAt: string,
  trackId: string,
  title: string,
  artist: string,
  album?: string,
  albumId?: string,
  playbackContext?: string,
): Promise<LocalListening> {
  return listeningSchema.parse({
    id: await stableId(provider, occurredAt, trackId),
    provider,
    occurredAt,
    trackId,
    title,
    artist,
    album,
    albumId: albumId && /^[A-Za-z0-9]{22}$/.test(albumId) ? albumId : undefined,
    playbackContext:
      playbackContext &&
      /^spotify:(album|playlist|show|artist):[A-Za-z0-9]{22}$/.test(
        playbackContext,
      )
        ? playbackContext
        : undefined,
    artistIds: [normalize(artist)],
    localDate: occurredAt.slice(0, 10),
    timeBasis: "utc",
    source: "playback",
  });
}
export async function normalizeSpotifyRecent(raw: unknown) {
  return Promise.all(
    spotifyPage
      .parse(raw)
      .items.map((row) =>
        event(
          "spotify",
          new Date(row.played_at).toISOString(),
          "spotify:track:" + row.track.id,
          row.track.name,
          row.track.artists[0].name,
          row.track.album?.name,
          row.track.album?.id,
          row.context?.uri,
        ),
      ),
  );
}
export async function normalizeLastfmRecent(raw: unknown) {
  return Promise.all(
    lastfmPage
      .parse(raw)
      .recenttracks.track.filter((row) => row.date)
      .map((row) => {
        const artist = row.artist["#text"];
        return event(
          "lastfm",
          new Date(Number(row.date!.uts) * 1000).toISOString(),
          JSON.stringify([normalize(artist), normalize(row.name)]),
          row.name,
          artist,
          row.album?.["#text"],
        );
      }),
  );
}

export async function ingestProviderHistory(
  provider: "spotify" | "lastfm",
  raw: unknown,
) {
  const rows = await (provider === "spotify"
    ? normalizeSpotifyRecent(raw)
    : normalizeLastfmRecent(raw));
  return ingestMusicRows(rows);
}
