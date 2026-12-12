import { searchPublications } from './publication-search';
import { searchImageOcr } from './image-ocr';
import { searchLibrary, type LibraryHit } from './library-search';

type PublicationHit = { memoryId: string; title: string; snippet: string; score: number };
type ImageHit = { mediaId: string; snippet: string; score: number };

/** Fuse independent ranked lists without comparing their raw BM25 scores. */
export function fuseSearchResults(publications: PublicationHit[], images: ImageHit[], library: LibraryHit[] = []) {
  const ranked = [
    ...publications.map((hit, index) => ({ ...hit, kind: 'publication' as const, rankScore: 1 / (60 + index + 1) })),
    ...library.map((hit, index) => ({ ...hit, kind: 'library' as const, rankScore: 1 / (60 + index + 1) })),
    ...images.map((hit, index) => ({ ...hit, kind: 'image' as const, rankScore: 1 / (60 + index + 1) })),
  ];
  return ranked.sort((a, b) => b.rankScore - a.rankScore).slice(0, 50);
}

export async function searchUnified(env: Env, url: URL, owner: string): Promise<Response> {
  const [publications, images, library] = await Promise.all([
    searchPublications(env, url),
    searchImageOcr(env, url),
    searchLibrary(env.DB, owner, url),
  ]);
  if (!publications.ok || !images.ok)
    return Response.json({ error: 'Search unavailable' }, { status: 503 });
  const notes = await publications.json() as { results: PublicationHit[] };
  const media = await images.json() as { results: ImageHit[] };
  return Response.json({ results: fuseSearchResults(notes.results, media.results, library) }, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
