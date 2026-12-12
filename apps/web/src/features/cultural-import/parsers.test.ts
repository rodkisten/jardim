import { describe, expect, it } from "vitest";
import {
  isNetflixHistory,
  isSpotifyHistory,
  parseNetflixPlay,
  parseSpotifyPlay,
} from "./parsers";

describe("cultural archive parsers", () => {
  it("recognizes split Spotify history and excludes account files", () => {
    expect(isSpotifyHistory("export/Streaming_History_Audio_2016_1.json")).toBe(
      true,
    );
    expect(isSpotifyHistory("export/Streaming_History_Video_2026.json")).toBe(
      true,
    );
    expect(isSpotifyHistory("export/Userdata.json")).toBe(false);
    expect(
      isNetflixHistory("export/CONTENT_INTERACTION/ViewingActivity.csv"),
    ).toBe(true);
  });
  it("normalizes a track without retaining private fields", () => {
    const play = parseSpotifyPlay({
      ts: "2026-01-01T12:00:00Z",
      ms_played: 1000,
      master_metadata_track_name: "Example",
      ip_addr: "192.0.2.1",
    });
    expect(play).toMatchObject({
      provider: "spotify",
      kind: "track",
      durationMs: 1000,
      title: "Example",
    });
    expect(play).not.toHaveProperty("ip_addr");
  });
  it("supports podcasts and audiobooks", () => {
    const base = { ts: "2026-01-01T12:00:00Z", ms_played: 1000 };
    expect(parseSpotifyPlay({ ...base, episode_name: "Episode" })?.kind).toBe(
      "episode",
    );
    expect(parseSpotifyPlay({ ...base, audiobook_title: "Book" })?.kind).toBe(
      "audiobook",
    );
    expect(parseSpotifyPlay({ ...base, ms_played: -1 })).toBeNull();
  });
  it("normalizes Netflix duration and profile", () => {
    expect(
      parseNetflixPlay({
        "Profile Name": "Example",
        Title: "Film",
        "Start Time": "2026-01-01 12:00:00",
        Duration: "01:02:03",
      }),
    ).toMatchObject({
      durationMs: 3723000,
      profile: "Example",
      timestamp: "2026-01-01T12:00:00.000Z",
    });
    expect(parseNetflixPlay({})).toBeNull();
  });
});
