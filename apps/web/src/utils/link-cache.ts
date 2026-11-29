import Dexie, { type Table } from 'dexie';
export type LinkMetadata = {
  url: string;
  title: string;
  description: string;
  host: string;
  image?: Blob;
  updatedAt: number;
};
class LinkCache extends Dexie {
  entries!: Table<LinkMetadata, string>;
  constructor() {
    super('jardim-link-cache');
    this.version(1).stores({ entries: 'url,updatedAt' });
  }
}
export const linkCache = new LinkCache();
const inFlight = new Map<string, Promise<LinkMetadata | undefined>>();
const retryAfter = new Map<string, number>();

export async function loadLink(url: string, signal: AbortSignal) {
  if (signal.aborted) return undefined;
  let key: string;
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    key = parsed.href;
  } catch {
    return undefined;
  }
  let request = inFlight.get(key);
  if (!request) {
    request = refreshLink(key).finally(() => inFlight.delete(key));
    inFlight.set(key, request);
  }
  const result = await request;
  return signal.aborted ? undefined : result;
}

async function refreshLink(url: string): Promise<LinkMetadata | undefined> {
  const cached = await linkCache.entries.get(url).catch(() => undefined);
  if (cached && (Date.now() - cached.updatedAt < 86400000 || !navigator.onLine)) return cached;
  if (!navigator.onLine || (retryAfter.get(url) ?? 0) > Date.now()) return cached;
  const deferRetry = () => {
    if (retryAfter.size >= 200) retryAfter.delete(retryAfter.keys().next().value!);
    retryAfter.set(url, Date.now() + 60000);
  };
  try {
    const response = await fetch('/v2/link-preview?url=' + encodeURIComponent(url), { signal: AbortSignal.timeout(20000) });
    if (!response.ok) { deferRetry(); return cached; }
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
    let image: Blob | undefined;
    if (
      typeof data.image === 'string' &&
      /^data:image\/(jpeg|png|webp|avif);base64,/.test(data.image) &&
      data.image.length < 350000
    ) {
      image = await fetch(data.image)
        .then((r) => r.blob())
        .catch(() => undefined);
    }
    const entry = {
      url,
      image,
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
    deferRetry();
    return cached;
  }
}
