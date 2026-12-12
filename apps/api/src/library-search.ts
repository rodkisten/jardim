import { ocrSearchExpression } from './image-ocr';

export type LibraryHit = {
  unitId: number;
  editionId: string;
  workId: string;
  title: string;
  reference: string;
  snippet: string;
  score: number;
};

/** Reuse the existing Scriptorium index and enforce owner scope on every join. */
export async function searchLibrary(db: D1Database, owner: string, url: URL) {
  const query = ocrSearchExpression((url.searchParams.get('q') ?? '').slice(0, 500));
  if (!owner || !query) return [];
  const rows = await db.prepare(
    "SELECT u.id AS unitId, e.id AS editionId, w.id AS workId, w.title, u.reference, snippet(scriptorium_search, -1, '', '', '…', 24) AS snippet, bm25(scriptorium_search, 4, 1) AS score FROM scriptorium_search JOIN scriptorium_units u ON u.id=scriptorium_search.rowid JOIN scriptorium_editions e ON e.id=u.edition_id AND e.owner_id=u.owner_id JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id WHERE scriptorium_search MATCH ? AND u.owner_id=? ORDER BY score, u.id LIMIT 50",
  ).bind(query, owner).all<LibraryHit>();
  return rows.results;
}
