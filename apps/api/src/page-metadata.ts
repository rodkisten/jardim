import { cachePreviewImage } from "./preview-image-cache";
import { normalizeUrl, resolvePageMetadata } from "./link-preview";

type PageMetadata = NonNullable<
  Awaited<ReturnType<typeof resolvePageMetadata>>
> & {
  imageAsset?: string;
  iconAsset?: string;
};

/** Private D1 cache; never share captured browsing URLs through a public CDN. */
export async function cachedPageMetadata(
  env: Env,
  rawUrl: string,
): Promise<PageMetadata | null> {
  const url = normalizeUrl(rawUrl);
  if (!url || url.search) return null;
  const now = Date.now();
  const cached = await env.DB.prepare(
    "SELECT payload FROM page_metadata WHERE url=? AND expires_at>?",
  )
    .bind(url.href, now)
    .first<{ payload: string }>();
  if (cached) return JSON.parse(cached.payload) as PageMetadata;
  const metadata = await resolvePageMetadata(url.href);
  if (!metadata) return null;
  const [imageAsset, iconAsset] = await Promise.all([
    cachePreviewImage(env, metadata.image),
    cachePreviewImage(env, metadata.icon),
  ]);
  const enriched = { ...metadata, imageAsset, iconAsset };
  await env.DB.prepare(
    "INSERT INTO page_metadata(url,payload,resolved_at,expires_at) VALUES(?,?,?,?) ON CONFLICT(url) DO UPDATE SET payload=excluded.payload,resolved_at=excluded.resolved_at,expires_at=excluded.expires_at",
  )
    .bind(url.href, JSON.stringify(enriched), now, now + 7 * 86400000)
    .run();
  return enriched;
}
