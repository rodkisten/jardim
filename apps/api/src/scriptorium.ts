import { originalPages } from "./alexandria/original-pages";
import { bibleNavigation } from "./scriptorium-bible";
import { uploadOriginal } from "./scriptorium-upload";
import { registerEdition, importUnits } from "./scriptorium-import";
import { annotations } from "./scriptorium-annotations";

/** Private library queries. The caller must authenticate and resolve the owner. */
export async function scriptorium(
  request: Request,
  db: D1Database,
  owner: string,
  bucket: R2Bucket,
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!owner) return reply({ error: "Unauthorized" }, 401);
  if (path === "/faith/scriptorium/annotations")
    return annotations(request, db, owner);
  if (path === "/faith/scriptorium/upload")
    return uploadOriginal(request, bucket, owner);
  if (
    request.method === "POST" &&
    ["/faith/scriptorium/editions", "/faith/scriptorium/import"].includes(path)
  ) {
    try {
      const raw = await request.text();
      if (raw.length > 2000000) return reply({ error: "Too large" }, 413);
      const input = JSON.parse(raw);
      if (path.endsWith("/editions")) {
        if (
          typeof input.sourceSha256 !== "string" ||
          !/^[a-f0-9]{64}$/.test(input.sourceSha256)
        )
          return reply({ error: "Invalid digest" }, 400);
        const sourceKey = "scriptorium/" + owner + "/" + input.sourceSha256;
        if (!(await bucket.head(sourceKey)))
          return reply({ error: "Original missing" }, 404);
        return reply(
          await registerEdition(db, owner, { ...input, sourceKey }),
          201,
        );
      }
      return reply(await importUnits(db, owner, input.edition, input.units));
    } catch {
      return reply({ error: "Import rejected" }, 400);
    }
  }
  if (request.method !== "GET")
    return reply({ error: "Method not allowed" }, 405);
  if (path === "/faith/scriptorium/bible")
    return bibleNavigation(url, db, owner);
  if (path === "/faith/scriptorium") {
    const rows = await db
      .prepare(
        "SELECT w.id, w.title, w.kind, e.id AS edition_id, e.label, e.language FROM scriptorium_works w JOIN scriptorium_editions e ON e.work_id=w.id AND e.owner_id=w.owner_id WHERE w.owner_id=? ORDER BY w.title,e.label",
      )
      .bind(owner)
      .all();
    return reply({ items: rows.results });
  }
  if (path === "/faith/scriptorium/search") {
    const query = (url.searchParams.get("q") ?? "").trim().slice(0, 256);
    const tokens = query.match(/[\p{L}\p{N}]+/gu) ?? [];
    if (!tokens.length) return reply({ items: [] });
    const expression = tokens
      .slice(0, 24)
      .map((token) => '"' + token + '"')
      .join(" AND ");
    const edition = url.searchParams.get("edition");
    const rows = await db
      .prepare(
        "SELECT u.id,u.edition_id,u.reference,u.body,u.source_page FROM scriptorium_search JOIN scriptorium_units u ON u.id=scriptorium_search.rowid WHERE scriptorium_search MATCH ? AND u.owner_id=? AND (? IS NULL OR u.edition_id=?) ORDER BY rank LIMIT 50",
      )
      .bind(expression, owner, edition, edition)
      .all();
    return reply({ items: rows.results });
  }
  if (path === "/faith/scriptorium/original-pages")
    return originalPages(url, db, bucket, owner);
  if (path === "/faith/scriptorium/original") {
    const edition = url.searchParams.get("edition");
    if (!edition) return reply({ error: "Missing edition" }, 400);
    const row = await db
      .prepare(
        "SELECT source_key FROM scriptorium_editions WHERE owner_id=? AND id=?",
      )
      .bind(owner, edition)
      .first<{ source_key: string }>();
    if (!row) return reply({ error: "Not found" }, 404);
    const original = await bucket.get(row.source_key);
    if (!original) return reply({ error: "Original missing" }, 404);
    const type = original.httpMetadata?.contentType ?? "application/pdf";
    const pdf = type === "application/pdf";
    const extension =
      type === "application/json"
        ? "json"
        : type === "application/epub+zip"
          ? "epub"
          : type === "text/html"
            ? "html"
            : type === "text/plain" || type.startsWith("text/plain;")
              ? "txt"
              : "bin";
    return new Response(original.body, {
      headers: {
        "Content-Type": pdf ? "application/pdf" : "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": pdf
          ? 'inline; filename="original.pdf"'
          : 'attachment; filename="original.' + extension + '"',
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  }
  if (path === "/faith/scriptorium/stats") {
    const edition = url.searchParams.get("edition");
    if (!edition) return reply({ error: "Missing edition" }, 400);
    const row = await db
      .prepare(
        "SELECT COUNT(*) AS total, COALESCE(MAX(ordinal), -1) AS lastOrdinal FROM scriptorium_units WHERE owner_id=? AND edition_id=?",
      )
      .bind(owner, edition)
      .first();
    return reply(row ?? { total: 0, lastOrdinal: -1 });
  }
  if (path === "/faith/scriptorium/outline") {
    const edition = url.searchParams.get("edition");
    if (!edition) return reply({ error: "Missing edition" }, 400);
    const rows = await db
      .prepare(
        "SELECT id,reference,ordinal FROM scriptorium_units WHERE owner_id=? AND edition_id=? AND (reference LIKE '§%' OR reference LIKE '%PARTE%' OR reference LIKE '%SECÇÃO%' OR reference LIKE '%SEÇÃO%' OR reference LIKE '%CAPÍTULO%' OR reference LIKE '%ARTIGO%') ORDER BY ordinal LIMIT 10000",
      )
      .bind(owner, edition)
      .all();
    return reply({ items: rows.results });
  }
  if (path === "/faith/scriptorium/units") {
    const edition = url.searchParams.get("edition");
    const after = Number(url.searchParams.get("after") ?? "-1");
    if (!edition || !Number.isSafeInteger(after) || after < -1)
      return reply({ error: "Invalid edition or cursor" }, 400);
    const rows = await db
      .prepare(
        "SELECT id,reference,ordinal,body,source_page FROM scriptorium_units WHERE owner_id=? AND edition_id=? AND ordinal>? ORDER BY ordinal LIMIT 100",
      )
      .bind(owner, edition, after)
      .all();
    return reply({ items: rows.results });
  }
  return reply({ error: "Not found" }, 404);
}
