import { readPreviewAsset } from "./preview-assets";

/** Schedule shared derivatives once per content-addressed image. */
export async function enqueueAmbientVariants(env: Env, id: string) {
  if (!/^[a-f0-9]{64}$/.test(id)) return;
  await env.DB.batch(
    Array.from({ length: 8 }, (_, seed) =>
      env.DB.prepare(
        "INSERT INTO ambient_variants(asset_id,seed) VALUES(?,?) ON CONFLICT DO NOTHING",
      ).bind(id, seed),
    ),
  );
}

/** Process a bounded batch with leased, compare-and-set claims. */
export async function processAmbientVariants(env: Env) {
  // Include previously enriched images without resetting existing variant jobs.
  const historical = await env.DB.prepare(
    "SELECT DISTINCT substr(json_extract(payload,'$.imageAsset'),20) AS asset_id FROM media_enrichment WHERE state='complete' AND json_valid(payload) AND json_extract(payload,'$.imageAsset') LIKE '/v2/preview-assets/%' AND NOT EXISTS (SELECT 1 FROM ambient_variants a WHERE a.asset_id=substr(json_extract(payload,'$.imageAsset'),20)) LIMIT 20",
  ).all<{ asset_id: string }>();
  for (const row of historical.results)
    await enqueueAmbientVariants(env, row.asset_id);
  const now = Date.now();
  const deadline = now + 60000;
  const rows = await env.DB.prepare(
    "SELECT asset_id,seed,attempts FROM ambient_variants WHERE state='pending' AND retry_at<=? ORDER BY retry_at LIMIT 12",
  )
    .bind(now)
    .all<{ asset_id: string; seed: number; attempts: number }>();
  for (let offset = 0; offset < rows.results.length; offset += 2) {
    if (Date.now() >= deadline) break;
    await Promise.all(
      rows.results.slice(offset, offset + 2).map(async (row) => {
        const claimedAt = Date.now();
        const claim = await env.DB.prepare(
          "UPDATE ambient_variants SET attempts=attempts+1,retry_at=? WHERE asset_id=? AND seed=? AND attempts=? AND state='pending' AND retry_at<=?",
        )
          .bind(
            claimedAt + 300000,
            row.asset_id,
            row.seed,
            row.attempts,
            claimedAt,
          )
          .run();
        if (!claim.meta.changes) return;
        try {
          const url = new URL(
            "/v2/preview-assets/" + row.asset_id,
            env.APP_ORIGIN,
          );
          url.searchParams.set("preset", "ambient");
          url.searchParams.set("seed", String(row.seed));
          const response = await readPreviewAsset(
            new Request(url),
            env,
            row.asset_id,
          );
          const ok =
            response.ok && !!response.headers.get("X-Jardim-Media-Engine");
          await response.body?.cancel();
          if (!ok) throw Error("Ambient unavailable");
          await env.DB.prepare(
            "UPDATE ambient_variants SET state='complete' WHERE asset_id=? AND seed=? AND attempts=?",
          )
            .bind(row.asset_id, row.seed, row.attempts + 1)
            .run();
        } catch {
          await env.DB.prepare(
            "UPDATE ambient_variants SET state=?,retry_at=? WHERE asset_id=? AND seed=? AND attempts=?",
          )
            .bind(
              row.attempts >= 5 ? "failed" : "pending",
              Date.now() + Math.min(86400000, 60000 * 2 ** (row.attempts + 1)),
              row.asset_id,
              row.seed,
              row.attempts + 1,
            )
            .run();
        }
      }),
    );
  }
}
