import { expect, test, vi } from "vitest";
import { recognizeOrbAudio } from "../apps/api/src/audio-transcript-transport";

const digest = "a".repeat(64);
const job = {
  media_id: "00000000-0000-4000-8000-000000000001",
  sha256: digest,
  attempts: 1,
  lease_token: "lease",
};
const key = "originals/tenants/jardim/asr/" + digest;
const meta = {
  etag: "v1",
  size: 3,
  httpMetadata: { contentType: "audio/webm" },
  customMetadata: { sha256: digest },
};
const payload = {
  schemaVersion: 1, engine: "faster-whisper", language: "pt", segments: [],
};

function fixture() {
  let staged = false;
  const fetch = vi.fn(async (request: Request) => {
    expect(request.url).toBe("https://media.migos.club/v1/audio/transcribe");
    expect(request.redirect).toBe("manual");
    expect(await request.json()).toEqual({ key });
    return Response.json(payload);
  });
  const env = {
    ORB_MEDIA_TOKEN: "fixture",
    ORB_MEDIA_API: { fetch },
    MEDIA: {
      head: vi.fn(async () => meta),
      get: vi.fn(async () => ({ ...meta, body: new Response("abc").body })),
    },
    ORB_MEDIA: {
      head: vi.fn(async () => staged ? meta : null),
      put: vi.fn(async () => { staged = true; }),
    },
  };
  return { env, fetch, runtime: env as unknown as Env };
}

test("stages the immutable audio once and never sends source bytes to the client", async () => {
  const { env, runtime, fetch } = fixture();
  expect(await recognizeOrbAudio(runtime, job)).toEqual(payload);
  expect(await recognizeOrbAudio(runtime, job)).toEqual(payload);
  expect(env.ORB_MEDIA.put).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("rejects changed audio before a paid recognition and rejects redirected responses", async () => {
  const { env, runtime, fetch } = fixture();
  env.MEDIA.head.mockResolvedValueOnce({ ...meta, customMetadata: { sha256: "b".repeat(64) } });
  await expect(recognizeOrbAudio(runtime, job)).rejects.toThrow("asr_invalid_source");
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValueOnce(new Response(null, { status: 302 }));
  await expect(recognizeOrbAudio(runtime, job)).rejects.toThrow("asr_remote_http_302");
});
