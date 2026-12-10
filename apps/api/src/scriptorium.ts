import { annotations } from './scriptorium-annotations';

/** Private library queries. The caller must authenticate and resolve the owner. */
export async function scriptorium(
  request: Request,
  db: D1Database,
  owner: string,
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');
  const reply = (data: unknown, status = 200) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
  if (!owner) return reply({ error: 'Unauthorized' }, 401);
  if (path === '/faith/scriptorium/annotations') return annotations(request, db, owner);
  if (request.method !== 'GET') return reply({ error: 'Method not allowed' }, 405);
  if (path === '/faith/scriptorium') {
    const rows = await db
      .prepare(
        'SELECT w.id, w.title, w.kind, e.id AS edition_id, e.label, e.language FROM scriptorium_works w JOIN scriptorium_editions e ON e.work_id=w.id AND e.owner_id=w.owner_id WHERE w.owner_id=? ORDER BY w.title,e.label',
      )
      .bind(owner)
      .all();
    return reply({ items: rows.results });
  }
  if (path === '/faith/scriptorium/search') {
    const query = (url.searchParams.get('q') ?? '').trim().slice(0, 256);
    const tokens = query.match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!tokens.length) return reply({ items: [] });
    const expression = tokens
      .slice(0, 24)
      .map((token) => '"' + token + '"')
      .join(' AND ');
    const edition = url.searchParams.get('edition');
    const rows = await db
      .prepare(
        'SELECT u.id,u.edition_id,u.reference,u.body,u.source_page FROM scriptorium_search JOIN scriptorium_units u ON u.id=scriptorium_search.rowid WHERE scriptorium_search MATCH ? AND u.owner_id=? AND (? IS NULL OR u.edition_id=?) ORDER BY rank LIMIT 50',
      )
      .bind(expression, owner, edition, edition)
      .all();
    return reply({ items: rows.results });
  }
  if (path === '/faith/scriptorium/units') {
    const edition = url.searchParams.get('edition');
    const after = Number(url.searchParams.get('after') ?? '-1');
    if (!edition || !Number.isSafeInteger(after) || after < -1)
      return reply({ error: 'Invalid edition or cursor' }, 400);
    const rows = await db
      .prepare(
        'SELECT id,reference,ordinal,body,source_page FROM scriptorium_units WHERE owner_id=? AND edition_id=? AND ordinal>? ORDER BY ordinal LIMIT 100',
      )
      .bind(owner, edition, after)
      .all();
    return reply({ items: rows.results });
  }
  return reply({ error: 'Not found' }, 404);
}
