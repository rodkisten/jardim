/** Private read-only activity archive. Session authentication happens in the main router. */
type ActivityRow = {
  id: string;
  source: string;
  product: string;
  detail: string;
  observedAt: string;
  receivedAt: string;
  url: string;
  device: string | null;
  mediaMetadata: string | null;
  previewPayload: string | null;
};
function queryText(value: string | null, max: number) {
  return (value || "").trim().slice(0, max);
}
function like(value: string) {
  return "%" + value.replace(/[\\%_]/g, (char) => "\\" + char) + "%";
}
export async function activityList(env: Env, url: URL) {
  const q = queryText(url.searchParams.get("q"), 100);
  const product = queryText(url.searchParams.get("product"), 80);
  const source = queryText(url.searchParams.get("source"), 40);
  if (
    source &&
    !["youtube_history", "google_my_activity", "imdb", "netflix"].includes(
      source,
    )
  )
    return Response.json({ error: "Origem inválida" }, { status: 400 });
  const limit = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("limit")) || 50),
  );
  if (!Number.isInteger(limit))
    return Response.json({ error: "Limite inválido" }, { status: 400 });
  const before = url.searchParams.get("before") || "";
  let cursor: { observedAt: string; id: string } | null = null;
  if (before) {
    try {
      const parsed: unknown = JSON.parse(before);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw Error();
      const candidate = parsed as Record<string, unknown>;
      if (
        typeof candidate.observedAt !== "string" ||
        !/^\d{4}-\d\d-\d\dT/.test(candidate.observedAt) ||
        candidate.observedAt.length > 40 ||
        typeof candidate.id !== "string" ||
        !/^[0-9a-f-]{36}$/.test(candidate.id)
      )
        throw Error();
      cursor = { observedAt: candidate.observedAt, id: candidate.id };
    } catch {
      return Response.json({ error: "Cursor inválido" }, { status: 400 });
    }
  }
  const filters: string[] = [];
  const bindings: (string | number)[] = [];
  if (source) {
    filters.push("a.source=?");
    bindings.push(source);
  }
  if (product) {
    filters.push("a.product=?");
    bindings.push(product);
  }
  if (q) {
    filters.push(
      "(a.detail LIKE ? ESCAPE '\\' OR a.product LIKE ? ESCAPE '\\')",
    );
    bindings.push(like(q), like(q));
  }
  if (cursor) {
    filters.push("(a.observed_at < ? OR (a.observed_at = ? AND a.id < ?))");
    bindings.push(cursor.observedAt, cursor.observedAt, cursor.id);
  }
  const where = filters.length ? "WHERE " + filters.join(" AND ") : "";
  const rows = await env.DB.prepare(
    `SELECT a.id,a.source,a.product,a.detail,a.observed_at AS observedAt,
      a.received_at AS receivedAt,a.url,d.name AS device,a.media_metadata AS mediaMetadata,m.payload AS previewPayload
      FROM activity_records a LEFT JOIN capture_devices d ON d.id=a.device_id
      LEFT JOIN media_enrichment m ON m.url=a.url AND m.state='complete'
      ${where} ORDER BY a.observed_at DESC,a.id DESC LIMIT ?`,
  )
    .bind(...bindings, limit + 1)
    .all<ActivityRow>();
  const items = rows.results
    .slice(0, limit)
    .map(({ mediaMetadata, previewPayload, ...row }) => ({
      ...row,
      ...(previewPayload ? { preview: JSON.parse(previewPayload) as unknown } : {}),
      ...(mediaMetadata
        ? { mediaMetadata: JSON.parse(mediaMetadata) as unknown }
        : {}),
    }));
  const last = items.at(-1);
  return Response.json({
    items,
    nextCursor:
      rows.results.length > limit && last
        ? JSON.stringify({ observedAt: last.observedAt, id: last.id })
        : null,
  });
}
export async function activityOverview(env: Env) {
  const last24 = new Date(Date.now() - 86400000).toISOString();
  const last7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const [count, trend, recent, logs, products] = await Promise.all([
    env.DB.prepare(
      "SELECT count(*) AS total,max(received_at) AS lastSync FROM activity_records",
    ).first<{ total: number; lastSync: string | null }>(),
    env.DB.prepare(
      "SELECT substr(observed_at,1,10) AS day,count(*) AS count FROM activity_records WHERE observed_at>=? GROUP BY day ORDER BY day",
    )
      .bind(last7)
      .all<{ day: string; count: number }>(),
    env.DB.prepare(
      "SELECT count(*) AS recent FROM activity_records WHERE received_at>=?",
    )
      .bind(last24)
      .first<{ recent: number }>(),
    env.DB.prepare(`SELECT l.id,l.event_id AS eventId,l.activity_id AS activityId,l.source,l.status,
      l.received_at AS receivedAt,d.name AS device,a.product,a.detail
      FROM capture_ingest_log l LEFT JOIN capture_devices d ON d.id=l.device_id
      LEFT JOIN activity_records a ON a.id=l.activity_id
      ORDER BY l.received_at DESC,l.rowid DESC LIMIT 40`).all<{
      id: string;
      eventId: string;
      activityId: string;
      source: string;
      status: string;
      receivedAt: string;
      device: string | null;
      product: string | null;
      detail: string | null;
    }>(),
    env.DB.prepare(
      "SELECT product,count(*) AS count FROM activity_records GROUP BY product ORDER BY count DESC LIMIT 30",
    ).all<{ product: string; count: number }>(),
  ]);
  return Response.json({
    total: count?.total ?? 0,
    lastSync: count?.lastSync ?? null,
    last24Hours: recent?.recent ?? 0,
    last7Days: trend.results,
    logs: logs.results,
    products: products.results,
    duplicatesLogged:
      (
        await env.DB.prepare(
          "SELECT count(*) AS count FROM capture_ingest_log WHERE status='duplicate'",
        ).first<{ count: number }>()
      )?.count ?? 0,
  });
}
