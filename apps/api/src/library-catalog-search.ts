import { originalOcrSnippet } from "./image-ocr";
import type { LibraryHit } from "./library-search";

type Catalog = {
  editionId: string;
  title: string;
  label: string;
  kind: string;
};
type CatalogRow = Omit<LibraryHit, "source" | "snippet" | "score"> & {
  body: string;
  kind: string;
};

function fold(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Titles and edition labels are metadata, not part of the body FTS index. */
export async function searchLibraryCatalog(
  db: D1Database,
  owner: string,
  term: string,
): Promise<LibraryHit[]> {
  const tokens =
    fold(term)
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 16) ?? [];
  if (!tokens.length) return [];
  const catalog = await db
    .prepare(
      "SELECT e.id AS editionId,w.title,w.kind,e.label FROM scriptorium_editions e JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id WHERE e.owner_id=?",
    )
    .bind(owner)
    .all<Catalog>();
  const editions = catalog.results
    .filter((row) => {
      const words =
        fold(row.title + " " + row.label).match(/[\p{L}\p{N}]+/gu) ?? [];
      return tokens.every((token) =>
        words.some((word) => word.startsWith(token)),
      );
    })
    .slice(0, 10);
  if (!editions.length) return [];
  const placeholders = editions.map(() => "?").join(",");
  const rows = await db
    .prepare(
      "SELECT u.id AS unitId,e.id AS editionId,w.id AS workId,w.title,w.kind,u.reference,u.ordinal,u.body FROM scriptorium_editions e JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id JOIN scriptorium_units u ON u.id=(SELECT first.id FROM scriptorium_units first WHERE first.owner_id=e.owner_id AND first.edition_id=e.id ORDER BY first.ordinal LIMIT 1) AND u.owner_id=e.owner_id WHERE e.owner_id=? AND e.id IN (" +
        placeholders +
        ") ORDER BY w.title,e.id",
    )
    .bind(owner, ...editions.map((row) => row.editionId))
    .all<CatalogRow>();
  return rows.results.map(({ body, kind, ...hit }) => ({
    ...hit,
    source: kind === "bible" ? "bible" : "alexandria",
    snippet: originalOcrSnippet(body, term),
    score: 0,
  }));
}
