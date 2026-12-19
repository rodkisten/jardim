export type BibleTarget = { book: string; chapter: number; verse: number };

type Unit = { unitId: number; editionId: string; body: string };
type Span = BibleTarget & {
  unitId: number;
  editionId: string;
  start: number;
  end: number;
};

function tokens(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

/** Map matched source units to an indexed verse only when its text matches. */
export async function findBibleTargets(
  db: D1Database,
  owner: string,
  units: Unit[],
  term: string,
) {
  const found = new Map<number, { target: BibleTarget; text: string }>();
  if (!units.length) return found;
  const terms = tokens(term).slice(0, 16);
  const byId = new Map(units.map((unit) => [unit.unitId, unit]));
  const placeholders = units.map(() => "?").join(",");
  const rows = await db
    .prepare(
      "SELECT s.unit_id AS unitId,r.edition_id AS editionId,r.book,r.chapter,r.verse,s.start_offset AS start,s.end_offset AS end FROM scriptorium_bible_spans s JOIN scriptorium_bible_references r ON r.id=s.reference_id AND r.owner_id=s.owner_id WHERE s.owner_id=? AND r.status IN ('candidate','verified') AND s.unit_id IN (" +
        placeholders +
        ") ORDER BY r.id,s.sequence",
    )
    .bind(owner, ...units.map((unit) => unit.unitId))
    .all<Span>();
  for (const span of rows.results) {
    const unit = byId.get(span.unitId);
    if (!unit || unit.editionId !== span.editionId || found.has(span.unitId))
      continue;
    const text = unit.body.slice(span.start, span.end);
    const words = tokens(text);
    if (terms.every((term) => words.some((word) => word.startsWith(term)))) {
      found.set(span.unitId, {
        target: { book: span.book, chapter: span.chapter, verse: span.verse },
        text,
      });
    }
  }
  return found;
}
