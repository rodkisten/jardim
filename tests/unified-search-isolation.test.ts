import { afterEach, expect, test, vi } from "vitest";
import { searchUnified } from "../apps/api/src/unified-search";
import { searchPublications } from "../apps/api/src/publication-search";
import { searchImageOcr } from "../apps/api/src/image-ocr";
import { searchLibrary } from "../apps/api/src/library-search";
import { searchAudioTranscripts } from "../apps/api/src/audio-transcript-search";

vi.mock("../apps/api/src/publication-search", () => ({
  searchPublications: vi.fn(),
}));
vi.mock("../apps/api/src/image-ocr", () => ({ searchImageOcr: vi.fn() }));
vi.mock("../apps/api/src/library-search", () => ({ searchLibrary: vi.fn() }));
vi.mock("../apps/api/src/audio-transcript-search", () => ({ searchAudioTranscripts: vi.fn() }));

const env = { DB: {} } as Env;
const url = new URL("https://example.test/search?q=memoria");

afterEach(() => vi.resetAllMocks());

test("retains image matches even when other search sources fail", async () => {
  vi.mocked(searchPublications).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchLibrary).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchAudioTranscripts).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchImageOcr).mockResolvedValue(
    Response.json({ results: [{ mediaId: "fixture", snippet: "Memória", score: -1 }] }),
  );
  const response = await searchUnified(env, url, "owner");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    results: [{ kind: "image", mediaId: "fixture" }],
  });
});

test("retains publication results if OCR returns an error response", async () => {
  vi.mocked(searchPublications).mockResolvedValue(
    Response.json({ results: [{ memoryId: "note", title: "Nota", snippet: "", score: -1 }] }),
  );
  vi.mocked(searchImageOcr).mockResolvedValue(new Response(null, { status: 503 }));
  vi.mocked(searchLibrary).mockResolvedValue([]);
  vi.mocked(searchAudioTranscripts).mockResolvedValue([]);
  const response = await searchUnified(env, url, "owner");
  expect(await response.json()).toMatchObject({
    results: [{ kind: "publication", memoryId: "note" }],
  });
});

test("reports an unavailable search when every source fails", async () => {
  vi.mocked(searchPublications).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchImageOcr).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchLibrary).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchAudioTranscripts).mockRejectedValue(Error("unavailable"));
  expect((await searchUnified(env, url, "owner")).status).toBe(503);
});

test("returns timestamped audio hits independently of other sources", async () => {
  vi.mocked(searchPublications).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchImageOcr).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchLibrary).mockRejectedValue(Error("unavailable"));
  vi.mocked(searchAudioTranscripts).mockResolvedValue([
    { mediaId: "voice", segmentId: 1, startMs: 2000, endMs: 4000, snippet: "Memória falada", score: -1 },
  ]);
  const response = await searchUnified(env, url, "owner");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    results: [{ kind: "audio", mediaId: "voice", segmentId: 1, startMs: 2000, endMs: 4000 }],
    unavailableSources: ["publication", "image", "library"],
  });
});
