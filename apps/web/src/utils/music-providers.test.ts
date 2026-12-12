import { describe, expect, it } from "vitest";
import {
  normalizeSpotifyRecent,
  normalizeLastfmRecent,
  spotifyProvider,
  musicBrainzProvider,
} from "./music-providers";

describe("music providers", () => {
  it("preserves enrichment adapters", () => {
    expect(spotifyProvider.id).toBe("spotify");
    expect(musicBrainzProvider.id).toBe("musicbrainz");
  });
  it("normalizes Spotify replay without inventing duration", async () => {
    const raw = {
      items: [
        {
          played_at: "2026-01-01T12:00:00Z",
          track: {
            id: "1234567890123456789012",
            name: "Track",
            artists: [{ name: "Artist" }],
            duration_ms: 180000,
          },
        },
      ],
    };
    const [a] = await normalizeSpotifyRecent(raw);
    const [b] = await normalizeSpotifyRecent(raw);
    expect(a.id).toBe(b.id);
    expect(a.playedMs).toBeUndefined();
  });
  it("ignores Last.fm now playing without timestamp", async () => {
    const rows = await normalizeLastfmRecent({
      recenttracks: {
        track: [{ name: "Track", artist: { "#text": "Artist" } }],
      },
    });
    expect(rows).toEqual([]);
  });
});
