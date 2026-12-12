import { cachedPageMetadata } from "./page-metadata";
import { normalizeUrl } from "./link-preview";

/** Bounded background work; failed pages cool down before another attempt. */
export async function enrichCapturedPages(env: Env) {
  const now = Date.now();
  const rows = await env.DB.prepare(
    "SELECT DISTINCT a.url FROM activity_records a LEFT JOIN page_metadata m ON m.url=a.url LEFT JOIN page_metadata_attempts p ON p.url=a.url WHERE a.source='google_my_activity' AND lower(a.product) IN ('discover','chrome') AND (a.detail LIKE '%…' OR a.detail LIKE '%...') AND instr(a.url,'?')=0 AND (m.expires_at IS NULL OR m.expires_at<=?) AND (p.retry_at IS NULL OR p.retry_at<=?) LIMIT 8",
  )
    .bind(now, now)
    .all<{ url: string }>();
  await Promise.allSettled(
    rows.results.map(async ({ url }) => {
      if (!normalizeUrl(url)) return;
      // Reserve before network access to prevent repeated failures on every cron.
      const claim = await env.DB.prepare(
        "INSERT INTO page_metadata_attempts(url,retry_at) VALUES(?,?) ON CONFLICT(url) DO UPDATE SET retry_at=excluded.retry_at WHERE page_metadata_attempts.retry_at<=?",
      )
        .bind(url, now + 86400000, now)
        .run();
      if (!claim.meta.changes) return;
      try {
        await cachedPageMetadata(env, url);
      } catch {
        console.warn("metadata.resolve_failed");
      }
    }),
  );
}
