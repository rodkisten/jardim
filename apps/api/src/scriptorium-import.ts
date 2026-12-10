type Unit = { reference: string; ordinal: number; body: string; sourcePage?: number };
/** Import validated, normalized units in bounded batches. Original files remain private. */
export async function importUnits(db: D1Database, owner: string, edition: string, units: Unit[]) {
  if (!owner || !edition || !Array.isArray(units) || !units.length || units.length > 50)
    throw new Error('Invalid batch');
  const existing = await db.prepare('SELECT id FROM scriptorium_editions WHERE owner_id=? AND id=?')
    .bind(owner, edition).first();
  if (!existing) throw new Error('Unknown edition');
  const seen = new Set<number>();
  const statements = units.map(unit => {
    if (!unit || typeof unit.reference !== 'string' || !unit.reference.trim() ||
        unit.reference.length > 256 || !Number.isSafeInteger(unit.ordinal) || unit.ordinal < 0 ||
        typeof unit.body !== 'string' || !unit.body.trim() || unit.body.length > 32000 ||
        (unit.sourcePage != null && (!Number.isSafeInteger(unit.sourcePage) || unit.sourcePage < 1)) ||
        seen.has(unit.ordinal)) throw new Error('Invalid unit');
    seen.add(unit.ordinal);
    return db.prepare(
      'INSERT INTO scriptorium_units(owner_id,edition_id,reference,ordinal,body,source_page) VALUES(?,?,?,?,?,?) ON CONFLICT(edition_id,ordinal) DO NOTHING'
    ).bind(owner,edition,unit.reference,unit.ordinal,unit.body,unit.sourcePage ?? null);
  });
  const results = await db.batch(statements);
  return { received: units.length, inserted: results.reduce((sum, result) => sum + (result.meta.changes ?? 0), 0) };
}
