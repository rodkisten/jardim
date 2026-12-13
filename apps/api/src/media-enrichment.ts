import {
  enqueueAmbientVariants,
  processAmbientVariants,
} from "./ambient-variants";
import { linkPreview, loadImage, normalizeUrl } from "./link-preview";
import { persistLinkPreview, readPreviewAsset } from "./preview-assets";

export function enqueueMedia(env: Env, raw: string, historical = false) {
  const url = normalizeUrl(raw);
  if (!url || url.protocol !== "https:") return undefined;
  if (
    url.search &&
    !(url.hostname === "www.youtube.com" && /^\?v=[\w-]{11}$/.test(url.search))
  )
    return undefined;
  return env.DB.prepare(
    "INSERT INTO media_enrichment(url,retry_at) VALUES(?,?) ON CONFLICT DO NOTHING",
  ).bind(url.href, historical ? 1 : 0);
}

export async function enrichedPreview(env: Env, request: URL) {
  const url = normalizeUrl(request.searchParams.get("url") ?? "");
  if (url) {
    const row = await env.DB.prepare(
      "SELECT payload FROM media_enrichment WHERE url=? AND state='complete'",
    )
      .bind(url.href)
      .first<{ payload: string }>();
    if (row?.payload)
      return new Response(row.payload, {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "private, no-store",
        },
      });
  }
  return persistLinkPreview(env, await linkPreview(request));
}

/** Discover historical records in bounded batches without resetting failed jobs. */
export async function backfillMediaEnrichment(env: Env) {
  const rows = await env.DB.prepare(
    "SELECT url FROM (SELECT DISTINCT url FROM activity_records WHERE source IN ('google_my_activity','youtube_history') AND url LIKE 'https://%' AND (instr(url,'?')=0 OR url LIKE 'https://www.youtube.com/watch?v=%') UNION SELECT DISTINCT 'https://open.spotify.com/track/' || json_extract(payload,'$.trackId') FROM integration_events WHERE source='spotify' AND json_valid(payload) AND json_extract(payload,'$.trackId') IS NOT NULL) AS candidates WHERE NOT EXISTS (SELECT 1 FROM media_enrichment m WHERE m.url=candidates.url) LIMIT 40",
  ).all<{ url: string }>();
  const jobs = rows.results.flatMap(({ url }) => {
    const job = enqueueMedia(env, url, true);
    // Record excluded URLs so they cannot starve later historical records.
    const normalized = normalizeUrl(url);
    const excluded = env.DB.prepare(
      "INSERT INTO media_enrichment(url,state) VALUES(?,'excluded') ON CONFLICT DO NOTHING",
    ).bind(url);
    return job
      ? normalized?.href === url
        ? [job]
        : [job, excluded]
      : [excluded];
  });
  if (jobs.length) await env.DB.batch(jobs);
}

export async function processMediaEnrichment(env: Env) {
  await backfillMediaEnrichment(env);
  const now = Date.now();
  const deadline = now + 90000;
  const rows = await env.DB.prepare(
    "SELECT url,attempts FROM media_enrichment WHERE state='pending' AND retry_at<=? ORDER BY retry_at LIMIT 12",
  )
    .bind(now)
    .all<{ url: string; attempts: number }>();
  for (let offset = 0; offset < rows.results.length; offset += 2) {
    if (Date.now() >= deadline) break;
    await Promise.all(
      rows.results.slice(offset, offset + 2).map(async (row) => {
        const claimedAt = Date.now();
        const claim = await env.DB.prepare(
          "UPDATE media_enrichment SET retry_at=?,attempts=attempts+1 WHERE url=? AND state='pending' AND retry_at<=? AND attempts=?",
        )
          .bind(claimedAt + 300000, row.url, claimedAt, row.attempts)
          .run();
        if (!claim.meta.changes) return;
        try {
          const request = new URL("/v2/link-preview", env.APP_ORIGIN);
          request.searchParams.set("url", row.url);
          const direct = await spotifyArtworkPreview(env, row.url);
          const response = await persistLinkPreview(
            env,
            direct ?? (await linkPreview(request)),
          );
          if (!response.ok) throw Error("Preview unavailable");
          const data = (await response.json()) as {
            imageAsset?: string;
            iconAsset?: string;
          };
          await prepareDerivatives(env, data);
          await env.DB.prepare(
            "UPDATE media_enrichment SET state='complete',payload=? WHERE url=? AND attempts=?",
          )
            .bind(JSON.stringify({ ...data, derivativeVersion: 2 }), row.url, row.attempts + 1)
            .run();
        } catch {
          await env.DB.prepare(
            "UPDATE media_enrichment SET state=?,retry_at=? WHERE url=? AND attempts=?",
          )
            .bind(
              row.attempts >= 5 ? "failed" : "pending",
              Date.now() + Math.min(86400000, 60000 * 2 ** (row.attempts + 1)),
              row.url,
              row.attempts + 1,
            )
            .run();
        }
      }),
    );
  }
  if (Date.now() < deadline) await upgradeCompletedPreviews(env);
  await processAmbientVariants(env);
}

/** Prefer trusted Spotify CDN artwork, retaining ordinary preview fallback. */
async function spotifyArtworkPreview(env: Env, url: string) {
  const id = /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})$/.exec(
    url,
  )?.[1];
  if (!id) return undefined;
  const event = await env.DB.prepare(
    "SELECT payload FROM integration_events WHERE source='spotify' AND json_valid(payload) AND json_extract(payload,'$.trackId')=? AND json_type(payload,'$.album.images')='array' ORDER BY received_at DESC LIMIT 1",
  )
    .bind(id)
    .first<{ payload: string }>();
  if (!event) return undefined;
  const data = JSON.parse(event.payload) as {
    title?: string;
    artists?: { name: string }[];
    album?: { images?: { url: string }[] };
  };
  const artwork = data.album?.images?.find((item) =>
    /^https:\/\/i\.scdn\.co\/image\/[a-f0-9]+$/i.test(item.url),
  );
  if (!artwork) return undefined;
  const image = await loadImage(artwork.url, url, fetch);
  if (!image) return undefined;
  return Response.json({
    title: data.title,
    description: data.artists?.map((a) => a.name).join(", "),
    host: "open.spotify.com",
    image,
  });
}

async function prepareDerivatives(env: Env, data: { imageAsset?: string; iconAsset?: string }) {
  const assets = [
    { asset: data.imageAsset, presets: ["thumbnail", "preview", "ambient"] },
    { asset: data.iconAsset, presets: ["favicon", "ambient"] },
  ];
  for (const { asset, presets } of assets) {
    const id = /^\/v2\/preview-assets\/([a-f0-9]{64})$/.exec(asset ?? "")?.[1];
    if (!id || !asset) continue;
    const marker = "preview-assets/enriched/v2/" + id + "/" + presets.join("-");
    if (await env.MEDIA.head(marker)) continue;
    for (const preset of presets) {
      const target = new URL(asset, env.APP_ORIGIN);
      target.searchParams.set("preset", preset);
      const rendered = await readPreviewAsset(new Request(target), env, id);
      const engine = rendered.headers.get("X-Jardim-Media-Engine");
      await rendered.body?.cancel();
      if (!rendered.ok || !engine) throw Error("Media transform unavailable");
    }
    await env.MEDIA.put(marker, "complete");
    if (asset === data.imageAsset) await enqueueAmbientVariants(env, id);
  }
}

/** Upgrade stored previews without refetching private browsing URLs. */
async function upgradeCompletedPreviews(env: Env) {
  const rows = await env.DB.prepare(
    "SELECT url,payload FROM media_enrichment WHERE state='complete' AND json_valid(payload) AND COALESCE(json_extract(payload,'$.derivativeVersion'),0)<2 AND retry_at<=? ORDER BY retry_at LIMIT 4",
  ).bind(Date.now()).all<{url: string; payload: string}>();
  for (const row of rows.results) {
    try {
      const data = JSON.parse(row.payload);
      await prepareDerivatives(env, data);
      await env.DB.prepare("UPDATE media_enrichment SET payload=? WHERE url=? AND payload=? AND state='complete'").bind(JSON.stringify({...data, derivativeVersion: 2}), row.url, row.payload).run();
    } catch {
      await env.DB.prepare("UPDATE media_enrichment SET retry_at=? WHERE url=? AND payload=?").bind(Date.now()+3600000,row.url,row.payload).run();
    }
  }
}
