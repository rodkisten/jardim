import { ocrSearchExpression, originalOcrSnippet } from "./image-ocr";
import { searchLibraryCatalog } from "./library-catalog-search";
import { searchBibleReference } from "./library-reference-search";
import { findBibleTargets, type BibleTarget } from "./library-bible-search";

export type LibraryHit = {
  unitId: number;
  editionId: string;
  workId: string;
  title: string;
  reference: string;
  ordinal: number;
  source: "alexandria" | "bible";
  snippet: string;
  bible?: BibleTarget;
  score: number;
};

type LibraryRow = Omit<LibraryHit, "snippet" | "source"> & {
  body: string;
};

const fields =
  "u.id AS unitId, e.id AS editionId, w.id AS workId, w.title, u.reference, u.ordinal, u.body";
const joins =
  " JOIN scriptorium_editions e ON e.id=u.edition_id AND e.owner_id=u.owner_id JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id";

/** Search each collection independently so Bible pages cannot crowd out books. */
async function searchCollection(
  db: D1Database,
  owner: string,
  term: string,
  expression: string,
  source: LibraryHit["source"],
): Promise<LibraryHit[]> {
  const scope = source === "bible" ? "w.kind='bible'" : "w.kind<>'bible'";
  const rows = await db
    .prepare(
      "SELECT " +
        fields +
        ", bm25(scriptorium_search, 4, 1) AS score FROM scriptorium_search JOIN scriptorium_units u ON u.id=scriptorium_search.rowid" +
        joins +
        " WHERE scriptorium_search MATCH ? AND u.owner_id=? AND " +
        scope +
        " ORDER BY score, u.id LIMIT 25",
    )
    .bind(expression, owner)
    .all<LibraryRow>();
  const targets =
    source === "bible"
      ? await findBibleTargets(db, owner, rows.results, term)
      : undefined;
  return rows.results.map(({ body, ...hit }) => {
    const match = targets?.get(hit.unitId);
    return {
      ...hit,
      source,
      bible: match?.target,
      reference: match
        ? match.target.book +
          " " +
          match.target.chapter +
          ":" +
          match.target.verse
        : hit.reference,
      snippet: originalOcrSnippet(match?.text ?? body, term),
    };
  });
}

/** Reuse the owner-scoped Scriptorium FTS index without downloading the corpus. */
export async function searchLibrary(db: D1Database, owner: string, url: URL) {
  const term = (url.searchParams.get("q") ?? "").slice(0, 500);
  const expression = ocrSearchExpression(term);
  if (!owner || !expression) return [];
  const canonical = await searchBibleReference(db, owner, term);
  if (canonical.length) return canonical;
  const [alexandria, bible, catalog] = await Promise.all([
    searchCollection(db, owner, term, expression, "alexandria"),
    searchCollection(db, owner, term, expression, "bible"),
    searchLibraryCatalog(db, owner, term),
  ]);
  const ranked = Array.from(
    { length: Math.max(alexandria.length, bible.length) },
    (_, index) =>
      [alexandria[index], bible[index]].filter(
        (hit): hit is LibraryHit => !!hit,
      ),
  ).flat();
  const seen = new Set<number>();
  return [...catalog, ...ranked]
    .filter((hit) => {
      if (seen.has(hit.unitId)) return false;
      seen.add(hit.unitId);
      return true;
    })
    .slice(0, 50);
}
