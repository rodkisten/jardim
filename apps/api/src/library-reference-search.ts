import {
  parseVerseRange,
  resolveBibleReference,
} from "@rodkisten/jardim-contracts/bible-reference";
import type { LibraryHit } from "./library-search";

type ReferenceRow = Omit<
  LibraryHit,
  "source" | "snippet" | "bible" | "score"
> & {
  book: string;
  chapter: number;
  verse: number;
  body: string;
  start: number;
  end: number;
};

/** Resolve canonical references against the owner's imported Bible editions. */
export async function searchBibleReference(
  db: D1Database,
  owner: string,
  term: string,
): Promise<LibraryHit[]> {
  if (!/\d{1,3}(?:\s*[:,]\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?)?$/.test(term.trim()))
    return [];
  const names = await db
    .prepare(
      "SELECT DISTINCT book FROM scriptorium_bible_references WHERE owner_id=? AND status IN ('candidate','verified')",
    )
    .bind(owner)
    .all<{ book: string }>();
  const reference = resolveBibleReference(
    term,
    names.results.map((row) => row.book),
  );
  if (!reference) return [];
  const range = reference.verses
    ? parseVerseRange(reference.verses)
    : undefined;
  const rows = await db
    .prepare(
      "SELECT u.id AS unitId,e.id AS editionId,w.id AS workId,w.title,u.reference,u.ordinal,u.body,r.book,r.chapter,r.verse,s.start_offset AS start,s.end_offset AS end FROM scriptorium_bible_references r JOIN scriptorium_bible_spans s ON s.reference_id=r.id AND s.owner_id=r.owner_id JOIN scriptorium_units u ON u.id=s.unit_id AND u.owner_id=s.owner_id AND u.edition_id=r.edition_id JOIN scriptorium_editions e ON e.id=r.edition_id AND e.owner_id=r.owner_id JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id WHERE r.owner_id=? AND r.book=? AND r.chapter=? AND r.verse BETWEEN ? AND ? AND r.status IN ('candidate','verified') AND w.kind='bible' ORDER BY r.verse,e.id,s.sequence LIMIT 50",
    )
    .bind(
      owner,
      reference.book,
      reference.chapter,
      range?.[0] ?? 1,
      range?.[1] ?? 999,
    )
    .all<ReferenceRow>();
  const firstByEdition = new Map<string, LibraryHit>();
  for (const row of rows.results) {
    if (firstByEdition.has(row.editionId)) continue;
    const { book, chapter, verse, body, start, end, ...hit } = row;
    firstByEdition.set(row.editionId, {
      ...hit,
      source: "bible",
      reference: book + " " + chapter + ":" + verse,
      snippet: body.slice(start, end).slice(0, 500),
      bible: { book, chapter, verse },
      score: 0,
    });
  }
  return [...firstByEdition.values()];
}
