/** Resolve archived chapters only through an owned edition manifest. */
export async function originalPages(
  url: URL,
  db: D1Database,
  bucket: R2Bucket,
  owner: string,
) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const edition = url.searchParams.get("edition");
  if (!edition || !owner) return reply({ error: "Invalid edition" }, 400);
  const row = await db
    .prepare(
      "SELECT source_key FROM scriptorium_editions WHERE owner_id=? AND id=?",
    )
    .bind(owner, edition)
    .first<{ source_key: string }>();
  if (!row) return reply({ error: "Not found" }, 404);
  const manifest = await bucket.get(row.source_key);
  if (
    !manifest ||
    manifest.httpMetadata?.contentType !== "application/json" ||
    manifest.size > 100000
  )
    return reply({ items: [] });
  const data = await manifest.json<{
    documents?: { url: string; sha256: string; unitCount: number }[];
  }>();
  const items = (Array.isArray(data.documents) ? data.documents : []).filter(
    (item) => item && /^[a-f0-9]{64}$/.test(item.sha256),
  );
  const digest = url.searchParams.get("sha256");
  if (digest === null) return reply({ items });
  if (!items.some((item) => item.sha256 === digest))
    return reply({ error: "Not found" }, 404);
  const page = await bucket.get("scriptorium/" + owner + "/pages/" + digest);
  if (!page) return reply({ error: "Original missing" }, 404);
  return new Response(page.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition":
        'attachment; filename="chapter-' + digest + '.html"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
