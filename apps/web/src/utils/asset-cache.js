export const ASSET_CACHE = 'jardim-assets-v1';
const MAX_ENTRIES = 1200;
const MAX_BYTES = 2 * 1024 * 1024;
const TOTAL_BYTES = 128 * 1024 * 1024;
const pending = new Map();
let inventory;

async function getInventory(cache) {
  if (inventory) return inventory;
  const entries = new Map();
  for (const key of await cache.keys()) {
    const response = await cache.match(key);
    const size = Number(response?.headers.get('content-length'));
    if (size > 0 && size <= MAX_BYTES) entries.set(key.url, { key, size });
    else await cache.delete(key);
  }
  inventory = entries;
  return entries;
}

async function storeAsset(cache, request, response, size) {
  const entries = await getInventory(cache);
  let total = [...entries.values()].reduce((sum, entry) => sum + entry.size, 0);
  const previous = entries.get(request.url);
  if (previous) { total -= previous.size; entries.delete(request.url); }
  while (entries.size >= MAX_ENTRIES || total + size > TOTAL_BYTES) {
    const oldest = entries.entries().next().value;
    if (!oldest) break;
    await cache.delete(oldest[1].key);
    entries.delete(oldest[0]);
    total -= oldest[1].size;
  }
  await cache.put(request, response);
  entries.set(request.url, { key: request, size });
}
let writes = Promise.resolve();

export function isCacheableAsset({ request, url }, origin) {
  return request.method === 'GET' && !request.headers.has('range') &&
    url.origin === origin && /^\/v2\/preview-assets\/[a-f0-9]{64}$/.test(url.pathname) &&
    [...url.searchParams.keys()].every(key => key === 'preset') &&
    /^(?:preview|favicon|thumbnail|original)?$/.test(url.searchParams.get('preset') ?? '');
}

export async function cacheAsset(request, network = fetch, storage = caches) {
  let cache;
  let hit;
  try {
    cache = await storage.open(ASSET_CACHE);
    hit = await cache.match(request);
  } catch {
    return network(request);
  }
  if (hit) {
    const touch = writes.catch(() => {}).then(async () => {
      const entries = await getInventory(cache);
      const entry = entries.get(request.url);
      if (entry) {
        entries.delete(request.url);
        entries.set(request.url, entry);
      }
    });
    writes = touch;
    await touch.catch(() => {});
    return hit;
  }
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
          await storeAsset(cache, request, copy, length);
        });
        await writes.catch(() => {});
      }
      return response;
    })().finally(() => pending.delete(key));
    pending.set(key, task);
  }
  return (await pending.get(key)).clone();
}
