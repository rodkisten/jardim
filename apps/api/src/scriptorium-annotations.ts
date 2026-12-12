/** Owner-scoped annotation operations for immutable textual units. */
export async function annotations(
  request: Request,
  db: D1Database,
  owner: string,
): Promise<Response> {
  const url = new URL(request.url);
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!owner) return reply({ error: "Unauthorized" }, 401);
  const expectedOwner = request.headers.get("X-Annotation-Owner");
  if (expectedOwner !== null && expectedOwner !== owner)
    return reply({ error: "Annotation session changed" }, 403);
  if (request.method === "GET" && url.searchParams.get("scope") === "1")
    return reply({ owner });
  if (request.method === "GET") {
    const edition = url.searchParams.get("edition");
    const rows = await db
      .prepare(
        "SELECT a.*,u.reference,u.body,u.ordinal,u.edition_id FROM scriptorium_annotations a JOIN scriptorium_units u ON u.id=a.unit_id AND u.owner_id=a.owner_id WHERE a.owner_id=? AND (? IS NULL OR u.edition_id=?) ORDER BY a.created_at DESC,a.id LIMIT 500",
      )
      .bind(owner, edition, edition)
      .all();
    return reply({ items: rows.results });
  }
  if (request.method === "DELETE") {
    const id = url.searchParams.get("id");
    if (!id) return reply({ error: "Missing id" }, 400);
    await db
      .prepare("DELETE FROM scriptorium_annotations WHERE owner_id=? AND id=?")
      .bind(owner, id)
      .run();
    return reply({ ok: true });
  }
  if (request.method !== "POST")
    return reply({ error: "Method not allowed" }, 405);
  let input: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return reply({ error: "Too large" }, 413);
    input = JSON.parse(raw);
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw Error();
  } catch {
    return reply({ error: "Invalid body" }, 400);
  }
  const { unitId, kind, color, note, start, end, clientId } = input;
  if (
    clientId !== undefined &&
    (typeof clientId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        clientId,
      ))
  ) {
    return reply({ error: "Invalid client id" }, 400);
  }
  if (
    typeof unitId !== "number" ||
    !Number.isSafeInteger(unitId) ||
    typeof kind !== "string" ||
    !["highlight", "bookmark", "note"].includes(kind) ||
    (color != null &&
      (typeof color !== "string" ||
        !["yellow", "green", "blue", "pink", "purple"].includes(color))) ||
    (note != null && (typeof note !== "string" || note.length > 10000))
  )
    return reply({ error: "Invalid annotation" }, 400);
  const unit = await db
    .prepare("SELECT body FROM scriptorium_units WHERE owner_id=? AND id=?")
    .bind(owner, unitId)
    .first<{ body: string }>();
  if (!unit) return reply({ error: "Not found" }, 404);
  if (
    (start != null || end != null) &&
    (typeof start !== "number" ||
      typeof end !== "number" ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      end <= start ||
      end > unit.body.length)
  )
    return reply({ error: "Invalid range" }, 400);
  const id = typeof clientId === "string" ? clientId : crypto.randomUUID();
  await db
    .prepare(
      "INSERT INTO scriptorium_annotations(id,owner_id,unit_id,kind,color,note,start_offset,end_offset) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
    )
    .bind(
      id,
      owner,
      unitId,
      kind,
      color ?? null,
      note ?? null,
      start ?? null,
      end ?? null,
    )
    .run();
  const saved = await db
    .prepare(
      "SELECT id FROM scriptorium_annotations WHERE id=? AND owner_id=? AND unit_id=? AND kind=? AND color IS ? AND note IS ? AND start_offset IS ? AND end_offset IS ?",
    )
    .bind(
      id,
      owner,
      unitId,
      kind,
      color ?? null,
      note ?? null,
      start ?? null,
      end ?? null,
    )
    .first();
  if (!saved) return reply({ error: "Annotation id conflict" }, 409);
  return reply({ id }, 201);
}
