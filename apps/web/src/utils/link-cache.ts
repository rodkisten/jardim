import { measureAsync } from '../app/observability/performance';
import Dexie, { type Table } from 'dexie';
import { BoundedRequestPool, isFresh } from './request-pool';
import { decodePreviewImage } from './preview-image';
export type LinkMetadata = {
  url: string;
  title: string;
  description: string;
  host: string;
  image?: Blob;
  icon?: Blob;
  imageAsset?: string;
  iconAsset?: string;
  updatedAt: number;
  version?: number;
};
class LinkCache extends Dexie {
  entries!: Table<LinkMetadata, string>;
  constructor() {
    super('jardim-link-cache');
    this.version(1).stores({ entries: 'url,updatedAt' });
  }
}
export const linkCache = new LinkCache();
const remotePool = new BoundedRequestPool<LinkMetadata | undefined>(4);
const retryAfter = new Map<string, number>();

export async function loadLink(url: string, signal: AbortSignal, force = false) {
  if (signal.aborted) return undefined;
  let key: string;
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    key = parsed.href;
  } catch {
    return undefined;
  }
  const result = await refreshLink(key, force, signal);
  return signal.aborted ? undefined : result;
}

async function refreshLink(
  url: string,
  force: boolean,
  signal: AbortSignal,
): Promise<LinkMetadata | undefined> {
  const cached = await linkCache.entries.get(url).catch(() => undefined);
  if (
    cached &&
    ((!force &&
      cached.version === 10 &&
      isFresh(cached.updatedAt, cached.image || cached.imageAsset ? 86400000 : 300000)) ||
      !navigator.onLine)
  )
    return cached;
  if (!navigator.onLine || (!force && (retryAfter.get(url) ?? 0) > Date.now())) return cached;
  return remotePool.run(
    url,
    (sharedSignal) => measureAsync('preview.fetch', () => fetchLink(url, cached, sharedSignal)),
    signal,
    force ? 10 : 0,
  );
}

async function fetchLink(
  url: string,
  cached: LinkMetadata | undefined,
  signal: AbortSignal,
): Promise<LinkMetadata | undefined> {
  const deferRetry = () => {
    if (retryAfter.size >= 200) retryAfter.delete(retryAfter.keys().next().value!);
    retryAfter.set(url, Date.now() + 60000);
  };
  try {
    const response = await fetch('/v2/link-preview?url=' + encodeURIComponent(url), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    });
    if (!response.ok) {
      deferRetry();
      return cached;
    }
    const data = (await response.json()) as Omit<Partial<LinkMetadata>, 'image'> & {
      image?: string;
    };
    if (
      typeof data.title !== 'string' ||
      typeof data.description !== 'string' ||
      typeof data.host !== 'string'
    ) {
      deferRetry();
      return cached;
    }
    const asset = (value: unknown) =>
      typeof value === 'string' && /^\/v2\/preview-assets\/[a-f0-9]{64}$/.test(value)
        ? value
        : undefined;
    const imageAsset = asset(data.imageAsset);
    const iconAsset = asset(data.iconAsset);
    let image = decodePreviewImage(data.image);
    if (!image && !imageAsset) {
      try {
        const thumbnail = await fetch('/v2/link-thumbnail?url=' + encodeURIComponent(url), {
          signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
          cache: 'no-store',
        });
        if (
          thumbnail.ok &&
          /^image\/(jpeg|png|webp|avif|gif)$/.test(thumbnail.headers.get('content-type') ?? '')
        ) {
          const blob = await thumbnail.blob();
          if (blob.size > 0 && blob.size <= 1048576) image = blob;
        }
      } catch {
        console.warn('preview.thumbnail: binary fallback failed');
      }
    }
    if (signal.aborted) return cached;
    const entry = {
      url,
      image: image ?? cached?.image,
      imageAsset,
      iconAsset,
      icon: decodePreviewImage(data.icon) ?? cached?.icon,
      version: 10,
      title: data.title.slice(0, 240),
      description: data.description.slice(0, 500),
      host: data.host.slice(0, 255),
      updatedAt: Date.now(),
    };
    await linkCache
      .transaction('rw', linkCache.entries, async () => {
        await linkCache.entries.put(entry);
        const count = await linkCache.entries.count();
        if (count > 200)
          await linkCache.entries.bulkDelete(
            await linkCache.entries
              .orderBy('updatedAt')
              .limit(count - 200)
              .primaryKeys(),
          );
      })
      .catch(() => undefined);
    retryAfter.delete(url);
    return entry;
  } catch {
    if (signal.aborted) return cached;
    deferRetry();
    return cached;
  }
}
