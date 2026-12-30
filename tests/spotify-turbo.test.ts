import { expect, test } from "vitest";
import { knownSpotifyAlbums, spotifyAlbumArtworkHref } from "../apps/web/src/utils/spotify-artwork";
import { spotifyRetryAt } from "../apps/web/src/utils/spotify-request";

test("artwork shares verified album identity, never display names or conflicts", () => {
  const track = "spotify:track:" + "a".repeat(22);
  const other = "spotify:track:" + "b".repeat(22);
  const album = "c".repeat(22);
  const shared = knownSpotifyAlbums([{ trackId: track, albumId: album }, { trackId: other, albumId: album }]);
  expect(shared.get(track)).toBe(album);
  expect(spotifyAlbumArtworkHref(shared.get(other))).toBe("https://open.spotify.com/album/" + album);
  expect(knownSpotifyAlbums([{ trackId: track, albumId: album }, { trackId: track, albumId: "d".repeat(22) }]).has(track)).toBe(false);
  expect(knownSpotifyAlbums([{ trackId: track, albumId: "Same title" }]).size).toBe(0);
});
test("Spotify cooldown handles seconds, HTTP dates and missing values", () => {
  const now = 1_700_000_000_000;
  expect(spotifyRetryAt("42", now)).toBe(now + 42_000);
  expect(spotifyRetryAt(new Date(now + 15_000).toUTCString(), now)).toBe(now + 15_000);
  expect(spotifyRetryAt(null, now)).toBe(now + 60_000);
});
