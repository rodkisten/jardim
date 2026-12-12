import { z } from "@rodkisten/jardim-contracts";

export const profile = "pt-v1";

/** Quote user tokens so FTS operators cannot alter the query. */
export function ocrSearchExpression(value: string): string {
  return (value.normalize("NFC").match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])
    .slice(0, 16)
    .map((token) => '"' + token + '"*')
    .join(" AND ");
}

export async function searchImageOcr(env: Env, url: URL) {
  const query = ocrSearchExpression(
    (url.searchParams.get("q") ?? "").slice(0, 500),
  );
  if (!query) return Response.json({ results: [] });
  const rows = await env.DB.prepare(
    "SELECT ref.media_id AS mediaId, snippet(image_ocr_search, 1, '', '', '…', 24) AS snippet, result.engine, bm25(image_ocr_search) AS score FROM image_ocr_search JOIN image_ocr_results result ON result.id=image_ocr_search.result_id JOIN image_ocr_jobs job ON job.result_id=result.id JOIN image_ocr_refs ref ON ref.sha256=job.sha256 AND ref.profile=job.profile WHERE image_ocr_search MATCH ? AND job.profile=? ORDER BY score, ref.media_id LIMIT 50",
  )
    .bind(query, profile)
    .all();
  return Response.json({ results: rows.results });
}

export async function readImageOcr(env: Env, id: string) {
  if (!z.uuid().safeParse(id).success)
    return new Response("Invalid ID", { status: 400 });
  const row = await env.DB.prepare(
    "SELECT job.state, job.attempts, result.raw_text AS text, result.engine, result.payload FROM image_ocr_refs ref JOIN image_ocr_jobs job ON job.sha256=ref.sha256 AND job.profile=ref.profile LEFT JOIN image_ocr_results result ON result.id=job.result_id WHERE ref.media_id=? AND ref.profile=?",
  )
    .bind(id, profile)
    .first();
  return row
    ? Response.json(row)
    : new Response("Not indexed", { status: 404 });
}
