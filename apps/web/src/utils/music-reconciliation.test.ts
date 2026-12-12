import { describe, expect, it } from "vitest";
import { reconcileSpotifyPlayback } from "./music-reconciliation";
import type { LocalListening } from "./music-insights-local";
const row: LocalListening = {
  id: "spotify:api:1",
  provider: "spotify",
  source: "playback",
  trackId: "spotify:track:1234567890123456789012",
  artistIds: ["artist"],
  title: "Track",
  artist: "Artist",
  occurredAt: "2026-01-01T12:00:00.000Z",
  localDate: "2026-01-01",
};
describe("Spotify reconciliation", () => {
  it("prefers export with actual duration regardless of input order", () => {
    const exported = { ...row, id: "spotify:export", playedMs: 12345 };
    expect(reconcileSpotifyPlayback([row, exported])).toEqual([exported]);
    expect(reconcileSpotifyPlayback([exported, row])).toEqual([exported]);
  });
  it("preserves separate timestamps and manual events", () => {
    const other = {
      ...row,
      id: "spotify:export",
      occurredAt: "2026-01-01T12:00:01.000Z",
    };
    expect(reconcileSpotifyPlayback([row, other])).toHaveLength(2);
  });
});
