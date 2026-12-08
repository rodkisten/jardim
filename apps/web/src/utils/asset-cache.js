export const ASSET_CACHE = 'jardim-assets-v1';
const MAX_ENTRIES = 1200;
const MAX_BYTES = 2 * 1024 * 1024;
const pending = new Map();
let writes = Promise.resolve();

export function isCacheableAsset({ request, url }, origin) {
  return request.method === 'GET' && !request.headers.has('range') &&
    url.origin === origin && /^\/v2\/preview-assets\/[a-f0-9]{64}$/.test(url.pathname) &&
    [...url.searchParams.keys()].every(key => key === 'preset') &&
    /^(?:preview|favicon|thumbnail|original)?$/.test(url.searchParams.get('preset') ?? '');
}

export async function cacheAsset(request, network = fetch, storage = caches) {
  const cache = await storage.open(ASSET_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const key = request.url;
  if (!pending.has(key)) {
    const task = (async () => {
      const response = await network(request);
      const length = Number(response.headers.get('content-length'));
      const policy = response.headers.get('cache-control') ?? '';
      if (response.status === 200 && !response.redirected &&
          /^image\/(?:jpeg|png|webp|avif|gif)$/.test(response.headers.get('content-type') ?? '') &&
          !/no-store|no-cache/i.test(policy) && length > 0 && length <= MAX_BYTES) {
        const copy = response.clone();
        writes = writes.catch(() => {}).then(async () => {
          await cache.put(request, copy);
          const keys = await cache.keys();
          await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map(key => cache.delete(key)));
        });
        await writes.catch(() => {});
      }
      return response;
    })().finally(() => pending.delete(key));
    pending.set(key, task);
  }
  return (await pending.get(key)).clone();
}
