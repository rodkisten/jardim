import { ocrSearchExpression } from './image-ocr';

/** Search authoritative publication fields using weighted BM25. */
export async function searchPublications(env: Env, url: URL): Promise<Response> {
  const query = ocrSearchExpression((url.searchParams.get('q') ?? '').slice(0, 500));
  if (!query) return Response.json({ results: [] });
  const rows = await env.DB.prepare(
    "SELECT memory_id AS memoryId, title, snippet(publication_search, -1, '', '', '…', 24) AS snippet, bm25(publication_search, 0, 8, 1, 4) AS score FROM publication_search WHERE publication_search MATCH ? ORDER BY score, memory_id LIMIT 50",
  ).bind(query).all();
  return Response.json({ results: rows.results }, { headers: { 'Cache-Control': 'private, no-store' } });
}
