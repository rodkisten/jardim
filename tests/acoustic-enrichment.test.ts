import { describe, expect, it, vi } from "vitest";
import {
  acousticEnrichment,
  normalizeReccoBeats,
} from "../apps/api/src/acoustic-enrichment";

const id = "1dGr1c8CrMLDpV6mPbImSI";
const other = "1234567890123456789012";
const time = "2026-12-11T20:40:00.000Z";
const data = {
  id: "different-provider-id",
  href: "https://open.spotify.com/track/" + id,
  tempo: 68.534,
  energy: 0,
  danceability: 0.359,
  key: 7,
  mode: 1,
  loudness: -7.582,
  valence: 0.453,
  speechiness: null,
  acousticness: -1,
};

describe("ReccoBeats gateway", () => {
  it("maps exact identity and valid measurements without inventing absent ones", () => {
    expect(normalizeReccoBeats({ content: [data] }, [id, other], time)).toEqual(
      {
        status: "ok",
        observedAt: time,
        tracks: [
          {
            spotifyId: id,
            measurements: [
              { dimension: "bpm", value: 68.534 },
              { dimension: "energy", value: 0 },
              { dimension: "danceability", value: 0.359 },
              { dimension: "valence", value: 0.453 },
              { dimension: "key", value: 7 },
              { dimension: "mode", value: 1 },
              { dimension: "loudness", value: -7.582 },
            ],
          },
        ],
      },
    );
  });
  it("rejects unknown IDs and duplicate rows", () => {
    expect(() =>
      normalizeReccoBeats({ content: [data] }, [other], time),
    ).toThrow();
    expect(() =>
      normalizeReccoBeats({ content: [data, data] }, [id, other], time),
    ).toThrow();
  });
  it("validates a bounded, strict batch before making any request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    for (const body of [
      { ids: [id, id] },
      { ids: ["bad"] },
      { ids: [id], notes: "private" },
      { ids: [] },
    ])
      expect(
        (await acousticEnrichment(JSON.stringify(body), fetcher)).status,
      ).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("only sends exact IDs to fixed origin and rejects redirects", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ content: [data] }));
    const result = await acousticEnrichment(
      JSON.stringify({ ids: [id] }),
      fetcher,
    );
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe(
      "https://api.reccobeats.com/v1/audio-features?ids=" + id,
    );
    expect(init).toMatchObject({
      method: "GET",
      redirect: "error",
      headers: { Accept: "application/json" },
    });
    expect(await result.json()).toMatchObject({
      status: "ok",
      tracks: [{ spotifyId: id }],
    });
  });
  it("distinguishes missing, rate limit, blocked and malformed responses", async () => {
    const body = JSON.stringify({ ids: [id] });
    const fetcher = vi.fn<typeof fetch>();
    fetcher.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(
      await (await acousticEnrichment(body, fetcher)).json(),
    ).toMatchObject({
      status: "ok",
      tracks: [],
    });
    fetcher.mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "3600" } }),
    );
    const retry = (await (await acousticEnrichment(body, fetcher)).json()) as {
      status: string;
      retryAt: number;
    };
    expect(retry.status).toBe("retry");
    expect(retry.retryAt).toBeGreaterThanOrEqual(Date.now() + 3599_000);
    fetcher.mockResolvedValueOnce(new Response(null, { status: 403 }));
    expect(await (await acousticEnrichment(body, fetcher)).json()).toEqual({
      status: "blocked",
    });
    fetcher.mockResolvedValueOnce(Response.json({ unknown: [] }));
    expect(
      await (await acousticEnrichment(body, fetcher)).json(),
    ).toMatchObject({
      status: "retry",
    });
  });
  it("refuses oversized responses", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(" ".repeat(65_537)));
    expect(
      await (
        await acousticEnrichment(JSON.stringify({ ids: [id] }), fetcher)
      ).json(),
    ).toMatchObject({ status: "retry" });
  });
});
