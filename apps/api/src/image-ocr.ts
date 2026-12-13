import { z } from "@rodkisten/jardim-contracts";

export const profile = "pt-v1";

/** Quote user tokens so FTS operators cannot alter the query. */
export function ocrSearchExpression(value: string): string {
  return (value.normalize("NFC").match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])
    .slice(0, 16)
    .map((token) => '"' + token + '"*')
    .join(" AND ");
}

/** Select a bounded excerpt from the original OCR text, not its search index. */
export function originalOcrSnippet(text: string, query: string): string {
  const fold = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
  const terms = (fold(query).match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 16);
  const words = text.trim().split(/\s+/);
  const match = words.findIndex((word) =>
    (fold(word).match(/[\p{L}\p{N}]+/gu) ?? []).some((token) =>
      terms.some((term) => token.startsWith(term)),
    ),
  );
  const start = Math.max(0, match - 5);
  const end = Math.min(words.length, start + 24);
  return (
    (start ? "…" : "") +
    words.slice(start, end).join(" ") +
    (end < words.length ? "…" : "")
  );
}

export async function searchImageOcr(env: Env, url: URL) {
  const term = (url.searchParams.get("q") ?? "").slice(0, 500);
  const query = ocrSearchExpression(term);
  if (!query) return Response.json({ results: [] });
  const rows = await env.DB.prepare(
    "SELECT ref.media_id AS mediaId, result.raw_text AS rawText, result.engine, bm25(image_ocr_search) AS score FROM image_ocr_search JOIN image_ocr_results result ON result.id=image_ocr_search.result_id JOIN image_ocr_jobs job ON job.result_id=result.id JOIN image_ocr_refs ref ON ref.sha256=job.sha256 AND ref.profile=job.profile WHERE image_ocr_search MATCH ? AND job.profile=? ORDER BY score, ref.media_id LIMIT 50",
  )
    .bind(query, profile)
    .all<{ mediaId: string; rawText: string; engine: string; score: number }>();
  return Response.json({
    results: rows.results.map(({ rawText, ...hit }) => ({
      ...hit,
      snippet: originalOcrSnippet(rawText, term),
    })),
  });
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
