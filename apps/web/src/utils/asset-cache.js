export const ASSET_CACHE = "jardim-assets-v1";
const MAX_ENTRIES = 1200;
const MAX_BYTES = 2 * 1024 * 1024;
const TOTAL_BYTES = 128 * 1024 * 1024;
const pending = new Map();
const metrics = {
  hits: 0,
  misses: 0,
  coalesced: 0,
  avoidedBytes: 0,
  evictions: 0,
  errors: 0,
};

export async function assetCacheStats() {
  await writes.catch(() => {});
  const cache = await caches.open(ASSET_CACHE);
  const entries = await getInventory(cache);
  return {
    ...metrics,
    entries: entries.size,
    bytes: [...entries.values()].reduce((sum, entry) => sum + entry.size, 0),
    budget: await cacheBudget(),
  };
}
let inventory;
let lastCheckpoint = 0;
let dirtyTouches = 0;
let budget = TOTAL_BYTES;
let lastEstimate = 0;

async function cacheBudget() {
  if (Date.now() - lastEstimate < 60000) return budget;
  lastEstimate = Date.now();
  try {
    const { quota, usage } = await navigator.storage.estimate();
    if (Number.isFinite(quota) && Number.isFinite(usage)) {
      budget = Math.min(
        TOTAL_BYTES,
        Math.floor(Math.max(0, quota - usage) * 0.1),
      );
    }
  } catch {
    /* Keep the conservative default. */
  }
  return budget;
}
const orderKey = new URL("/__jardim_internal_asset_order", self.location.origin)
  .href;

async function persistOrder(cache, entries) {
  await cache.put(orderKey, new Response(JSON.stringify([...entries.keys()])));
  lastCheckpoint = Date.now();
  dirtyTouches = 0;
}

async function getInventory(cache) {
  if (inventory) return inventory;
  const entries = new Map();
  for (const key of await cache.keys()) {
    if (key.url === orderKey) continue;
    const response = await cache.match(key);
    const size = Number(response?.headers.get("content-length"));
    if (size > 0 && size <= MAX_BYTES) entries.set(key.url, { key, size });
    else await cache.delete(key);
  }
  try {
    const saved = await cache.match(orderKey);
    const order = saved ? await saved.json() : [];
    if (Array.isArray(order))
      for (const url of order) {
        const entry = entries.get(url);
        if (entry) {
          entries.delete(url);
          entries.set(url, entry);
        }
      }
  } catch {
    /* Recover using insertion order. */
  }
  inventory = entries;
  return entries;
}

async function storeAsset(cache, request, response, size) {
  const entries = await getInventory(cache);
  const limit = await cacheBudget();
  if (size > limit) return;
  let total = [...entries.values()].reduce((sum, entry) => sum + entry.size, 0);
  const previous = entries.get(request.url);
  if (previous) {
    total -= previous.size;
    entries.delete(request.url);
  }
  while (entries.size >= MAX_ENTRIES || total + size > limit) {
    const oldest = entries.entries().next().value;
    if (!oldest) break;
    await cache.delete(oldest[1].key);
    entries.delete(oldest[0]);
    metrics.evictions++;
    total -= oldest[1].size;
  }
  await cache.put(request, response);
  entries.set(request.url, { key: request, size });
  await persistOrder(cache, entries);
}
let writes = Promise.resolve();

export function isCacheableAsset({ request, url }, origin) {
  return (
    request.method === "GET" &&
    !request.headers.has("range") &&
    url.origin === origin &&
    /^\/v2\/preview-assets\/[a-f0-9]{64}$/.test(url.pathname) &&
    [...url.searchParams.keys()].every((key) => key === "preset") &&
    /^(?:preview|favicon|thumbnail|original)?$/.test(
      url.searchParams.get("preset") ?? "",
    )
  );
}

export async function cacheAsset(request, network = fetch, storage = caches) {
  let cache;
  let hit;
  try {
    cache = await storage.open(ASSET_CACHE);
    hit = await cache.match(request);
  } catch {
    metrics.errors++;
    return network(request);
  }
  if (hit) {
    metrics.hits++;
    metrics.avoidedBytes += Number(hit.headers.get("content-length")) || 0;
    const touch = writes
      .catch(() => {})
      .then(async () => {
        const entries = await getInventory(cache);
        const entry = entries.get(request.url);
        if (entry) {
          entries.delete(request.url);
          entries.set(request.url, entry);
          dirtyTouches++;
          if (dirtyTouches >= 32 || Date.now() - lastCheckpoint >= 30000)
            await persistOrder(cache, entries);
        }
      });
    writes = touch;
    await touch.catch(() => {});
    return hit;
  }
  const key = request.url;
  if (pending.has(key)) metrics.coalesced++;
  else {
    metrics.misses++;
    const task = (async () => {
      const response = await network(request);
      const length = Number(response.headers.get("content-length"));
      const policy = response.headers.get("cache-control") ?? "";
      if (
        response.status === 200 &&
        !response.redirected &&
        /^image\/(?:jpeg|png|webp|avif|gif)$/.test(
          response.headers.get("content-type") ?? "",
        ) &&
        !/no-store|no-cache/i.test(policy) &&
        length > 0 &&
        length <= MAX_BYTES
      ) {
        const copy = response.clone();
        writes = writes
          .catch(() => {})
          .then(async () => {
            await storeAsset(cache, request, copy, length);
          });
        await writes.catch(() => {
          metrics.errors++;
        });
      }
      return response;
    })().finally(() => pending.delete(key));
    pending.set(key, task);
  }
  return (await pending.get(key)).clone();
}
