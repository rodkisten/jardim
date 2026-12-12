import { describe, it, expect } from "vitest";
import { spotifyUri } from "./spotify-embed";
describe("Spotify URI", () => {
  for (const kind of ["track", "album", "playlist", "episode", "show"])
    it(kind, () =>
      expect(
        spotifyUri(
          "https://open.spotify.com/" +
            kind +
            "/1234567890123456789012?si=test",
        ),
      ).toBe("spotify:" + kind + ":1234567890123456789012"),
    );
  it("rejects foreign hosts", () =>
    expect(
      spotifyUri("https://evil.example/track/1234567890123456789012"),
    ).toBeUndefined());
});
