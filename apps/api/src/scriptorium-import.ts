type Unit = {
  reference: string;
  ordinal: number;
  body: string;
  sourcePage?: number;
};
/** Import validated, normalized units in bounded batches. Original files remain private. */
export async function importUnits(
  db: D1Database,
  owner: string,
  edition: string,
  units: Unit[],
) {
  if (
    !owner ||
    !edition ||
    !Array.isArray(units) ||
    !units.length ||
    units.length > 50
  )
    throw new Error("Invalid batch");
  const existing = await db
    .prepare("SELECT id FROM scriptorium_editions WHERE owner_id=? AND id=?")
    .bind(owner, edition)
    .first();
  if (!existing) throw new Error("Unknown edition");
  const seen = new Set<number>();
  const statements = units.map((unit) => {
    if (
      !unit ||
      typeof unit.reference !== "string" ||
      !unit.reference.trim() ||
      unit.reference.length > 256 ||
      !Number.isSafeInteger(unit.ordinal) ||
      unit.ordinal < 0 ||
      typeof unit.body !== "string" ||
      !unit.body.trim() ||
      unit.body.length > 32000 ||
      (unit.sourcePage != null &&
        (!Number.isSafeInteger(unit.sourcePage) || unit.sourcePage < 1)) ||
      seen.has(unit.ordinal)
    )
      throw new Error("Invalid unit");
    seen.add(unit.ordinal);
    return db
      .prepare(
        "INSERT INTO scriptorium_units(owner_id,edition_id,reference,ordinal,body,source_page) VALUES(?,?,?,?,?,?) ON CONFLICT(edition_id,ordinal) DO NOTHING",
      )
      .bind(
        owner,
        edition,
        unit.reference,
        unit.ordinal,
        unit.body,
        unit.sourcePage ?? null,
      );
  });
  const results = await db.batch(statements);
  return {
    received: units.length,
    inserted: results.reduce(
      (sum, result) => sum + (result.meta.changes ?? 0),
      0,
    ),
  };
}

/** Register a private edition after its original has been stored. */
export async function registerEdition(
  db: D1Database,
  owner: string,
  input: {
    title: string;
    kind: string;
    label: string;
    sourceSha256: string;
    sourceKey: string;
  },
) {
  if (
    !owner ||
    !input ||
    typeof input.title !== "string" ||
    !input.title.trim() ||
    input.title.length > 256 ||
    typeof input.label !== "string" ||
    !input.label.trim() ||
    input.label.length > 256 ||
    !["bible", "catechism", "book", "document"].includes(input.kind) ||
    typeof input.sourceSha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(input.sourceSha256) ||
    input.sourceKey !== "scriptorium/" + owner + "/" + input.sourceSha256
  )
    throw new Error("Invalid edition");
  const existing = await db
    .prepare(
      "SELECT id FROM scriptorium_editions WHERE owner_id=? AND source_sha256=?",
    )
    .bind(owner, input.sourceSha256)
    .first<{ id: string }>();
  if (existing) return existing;
  const work = crypto.randomUUID();
  const id = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        "INSERT INTO scriptorium_works(id,owner_id,title,kind) VALUES(?,?,?,?)",
      )
      .bind(work, owner, input.title, input.kind),
    db
      .prepare(
        "INSERT INTO scriptorium_editions(id,owner_id,work_id,label,source_sha256,source_key) VALUES(?,?,?,?,?,?)",
      )
      .bind(id, owner, work, input.label, input.sourceSha256, input.sourceKey),
  ]);
  return { id };
}
