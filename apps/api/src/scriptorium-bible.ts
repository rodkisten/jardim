/** Candidate references retain their provenance and verification status. */
export async function bibleNavigation(url: URL, db: D1Database, owner: string) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const edition = url.searchParams.get("edition");
  const book = url.searchParams.get("book");
  const chapter = url.searchParams.get("chapter");
  if (!edition || edition.length > 128 || (book && book.length > 128))
    return reply({ error: "Invalid edition or book" }, 400);
  const scope =
    "owner_id=? AND edition_id=? AND status IN ('candidate','verified')";
  if (!book && url.searchParams.get("sequence") === "1") {
    const rows = await db
      .prepare(
        "SELECT book, chapter FROM scriptorium_bible_references WHERE " +
          scope +
          " GROUP BY book, chapter ORDER BY book, chapter",
      )
      .bind(owner, edition)
      .all();
    return reply({ items: rows.results });
  }
  if (!book) {
    const rows = await db
      .prepare(
        "SELECT book, COUNT(DISTINCT chapter) AS chapters, COUNT(*) AS references_count FROM scriptorium_bible_references WHERE " +
          scope +
          " GROUP BY book ORDER BY MIN(id)",
      )
      .bind(owner, edition)
      .all();
    return reply({ items: rows.results });
  }
  if (chapter === null) {
    const rows = await db
      .prepare(
        "SELECT chapter, COUNT(*) AS references_count FROM scriptorium_bible_references WHERE " +
          scope +
          " AND book=? GROUP BY chapter ORDER BY chapter",
      )
      .bind(owner, edition, book)
      .all();
    return reply({ items: rows.results });
  }
  const number = Number(chapter);
  if (!Number.isSafeInteger(number) || number < 1 || number > 150)
    return reply({ error: "Invalid chapter" }, 400);
  const rows = await db
    .prepare(
      "SELECT r.id,r.verse,r.part,r.status,s.sequence,s.start_offset,s.end_offset,u.id AS unit_id,u.source_page,u.ordinal,u.body FROM scriptorium_bible_references r JOIN scriptorium_bible_spans s ON s.reference_id=r.id AND s.owner_id=r.owner_id JOIN scriptorium_units u ON u.id=s.unit_id AND u.owner_id=r.owner_id AND u.edition_id=r.edition_id WHERE r.owner_id=? AND r.edition_id=? AND r.book=? AND r.chapter=? AND r.status IN ('candidate','verified') ORDER BY r.verse,r.part,s.sequence",
    )
    .bind(owner, edition, book, number)
    .all<{ body: string; start_offset: number; end_offset: number }>();
  return reply({
    items: rows.results.map(({ body, ...span }) => ({
      ...span,
      text: body.slice(span.start_offset, span.end_offset),
    })),
  });
}
