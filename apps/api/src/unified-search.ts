import { searchPublications } from "./publication-search";
import { searchImageOcr } from "./image-ocr";
import { searchLibrary, type LibraryHit } from "./library-search";
import { searchAudioTranscripts, type AudioHit } from "./audio-transcript-search";

type PublicationHit = {
  memoryId: string;
  title: string;
  snippet: string;
  score: number;
};
type ImageHit = { mediaId: string; snippet: string; score: number };

/** Fuse independent ranked lists without comparing their raw BM25 scores. */
export function fuseSearchResults(
  publications: PublicationHit[],
  images: ImageHit[],
  library: LibraryHit[] = [],
  audio: AudioHit[] = [],
) {
  const ranked = [
    ...publications.map((hit, index) => ({
      ...hit,
      kind: "publication" as const,
      rankScore: 1 / (60 + index + 1),
    })),
    ...library.map((hit, index) => ({
      ...hit,
      kind: "library" as const,
      rankScore: 1 / (60 + index + 1),
    })),
    ...audio.map((hit, index) => ({
      ...hit,
      kind: "audio" as const,
      rankScore: 1 / (60 + index + 1),
    })),
    ...images.map((hit, index) => ({
      ...hit,
      kind: "image" as const,
      rankScore: 1 / (60 + index + 1),
    })),
  ];
  return ranked.sort((a, b) => b.rankScore - a.rankScore).slice(0, 50);
}

async function readHits<T>(response: Promise<Response>): Promise<T[]> {
  const result = await response;
  if (!result.ok) throw Error("search_source_unavailable");
  return ((await result.json()) as { results: T[] }).results;
}

function sourceHits<T>(result: PromiseSettledResult<T[]>, source: string): T[] {
  if (result.status === "fulfilled") return result.value;
  console.warn("search.source_failed", { source });
  return [];
}

export async function searchUnified(
  env: Env,
  url: URL,
  owner: string,
): Promise<Response> {
  const [publications, images, library, audio] = await Promise.allSettled([
    readHits<PublicationHit>(searchPublications(env, url)),
    readHits<ImageHit>(searchImageOcr(env, url)),
    searchLibrary(env.DB, owner, url),
    searchAudioTranscripts(env.DB, url),
  ]);
  const notes = sourceHits(publications, "publications");
  const media = sourceHits(images, "images");
  const books = sourceHits(library, "library");
  const transcripts = sourceHits(audio, "audio");
  if (
    [publications, images, library, audio].every((item) => item.status === "rejected")
  )
    return Response.json({ error: "Search unavailable" }, { status: 503 });

  return Response.json(
    {
      results: fuseSearchResults(notes, media, books, transcripts),
      unavailableSources: [
        ...(publications.status === "rejected" ? ["publication"] : []),
        ...(images.status === "rejected" ? ["image"] : []),
        ...(library.status === "rejected" ? ["library"] : []),
        ...(audio.status === "rejected" ? ["audio"] : []),
      ],
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
