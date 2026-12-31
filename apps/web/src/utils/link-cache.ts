import { measureAsync } from "../app/observability/performance";
import Dexie, { type Table } from "dexie";
import { BoundedRequestPool, isFresh } from "./request-pool";
import { culturalLink } from "./cultural-link";
import { spotifyRetryAt } from "./spotify-request";
import { decodePreviewImage } from "./preview-image";
import { measureSpotify, spotifyCount, spotifyTiming } from "./spotify-performance";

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
    super("jardim-link-cache");
    this.version(1).stores({ entries: "url,updatedAt" });
  }
}

export const linkCache = new LinkCache();

// HTTP/2 suporta multiplexação; 8 slots evitam fila em listas longas de cards
const remotePool = new BoundedRequestPool<LinkMetadata | undefined>(8);
const retryAfter = new Map<string, number>();
let spotifyPreviewCooldown = 0;

// Cache L1 em memória (LRU simples) para resposta instantânea sem I/O de IndexedDB
const memoryCache = new Map<string, LinkMetadata>();
const MEMORY_CACHE_LIMIT = 300;

const ASSET_PATH_RE = /^\/v2\/preview-assets\/[a-f0-9]{64}$/;
const IMAGE_MIME_RE = /^image\/(jpeg|png|webp|avif|gif)$/;
const CURRENT_VERSION = 10;
const SPOTIFY_PREVIEW_TTL = 86_400_000;
const PERSISTED_LIMIT = 300;

function previewKey(url: string) {
  const parsed = new URL(url);
  const cultural = culturalLink(url);
  if (cultural?.provider === "Spotify") return cultural.href;
  parsed.hash = "";
  return parsed.href;
}

function setMemoryCache(url: string, entry: LinkMetadata) {
  if (memoryCache.has(url)) memoryCache.delete(url);
  else if (memoryCache.size >= MEMORY_CACHE_LIMIT) {
    memoryCache.delete(memoryCache.keys().next().value!);
  }
  memoryCache.set(url, entry);
}

function isSpotifyPreview(entry: LinkMetadata) {
  return entry.host === "open.spotify.com" || culturalLink(entry.url)?.provider === "Spotify";
}

function isAllowedPreview(entry: LinkMetadata): boolean {
  return !isSpotifyPreview(entry) || isFresh(entry.updatedAt, SPOTIFY_PREVIEW_TTL);
}

function isEntryFresh(entry: LinkMetadata): boolean {
  const ttl = entry.image || entry.imageAsset ? 86_400_000 : 300_000;
  return entry.version === CURRENT_VERSION && isFresh(entry.updatedAt, ttl);
}

/**
 * Permite leitura síncrona antes mesmo do useEffect rodar no componente.
 */
export function getCachedLinkSync(url: string): LinkMetadata | undefined {
  try {
    const key = previewKey(url);
    const entry = memoryCache.get(key);
    if (!entry || !isAllowedPreview(entry)) return undefined;
    setMemoryCache(key, entry);
    return entry;
  } catch {
    return undefined;
  }
}

export async function loadLink(
  url: string,
  signal: AbortSignal,
  force = false,
  onRevalidated?: (fresh: LinkMetadata) => void,
): Promise<LinkMetadata | undefined> {
  if (signal.aborted) return undefined;

  let key: string;
  try {
    key = previewKey(url);
  } catch {
    return undefined;
  }

  const result = await refreshLink(key, force, signal, onRevalidated);
  return signal.aborted ? undefined : result;
}

async function refreshLink(
  url: string,
  force: boolean,
  signal: AbortSignal,
  onRevalidated?: (fresh: LinkMetadata) => void,
): Promise<LinkMetadata | undefined> {
  // 1. Tenta L1 (memória) antes de bater no IndexedDB
  const spotify = url.startsWith("https://open.spotify.com/");
  let cached = memoryCache.get(url);
  let tier: "preview.memory" | "preview.disk" = "preview.memory";
  if (!cached) {
    tier = "preview.disk";
    cached = await linkCache.entries.get(url).catch(() => undefined);
    if (cached) setMemoryCache(url, cached);
  }

  if (cached && !isAllowedPreview(cached)) {
    memoryCache.delete(url);
    cached = undefined;
  }

  if (spotify) spotifyCount(cached ? tier : "preview.miss");

  if (cached && ((!force && isEntryFresh(cached)) || !navigator.onLine)) {
    return cached;
  }

  if (
    !navigator.onLine ||
    (url.startsWith("https://open.spotify.com/") && spotifyPreviewCooldown > Date.now()) ||
    (!force && (retryAfter.get(url) ?? 0) > Date.now())
  ) {
    if (spotify) spotifyCount("preview.blocked");
    return cached;
  }

  const queuedAt = performance.now();
  if (spotify) spotifyCount(remotePool.hasPending(url) ? "preview.join" : "preview.new");
  const fetchTask = remotePool.run(
    url,
    (sharedSignal) => {
      if (spotify) {
        spotifyTiming("preview.queue", queuedAt);
        return measureSpotify("preview.network", () => fetchLink(url, cached, sharedSignal));
      }
      return measureAsync("preview.fetch", () => fetchLink(url, cached, sharedSignal));
    },
    signal,
    force ? 10 : 0,
  );

  // 2. Stale-While-Revalidate: se já temos dados antigos, entrega na hora
  // e atualiza silenciosamente quando a rede terminar
  if (cached && !force) {
    if (spotify) spotifyCount("preview.stale");
    void fetchTask.then((fresh) => {
      if (fresh && !signal.aborted) onRevalidated?.(fresh);
    }).catch(() => undefined);
    return cached;
  }

  return fetchTask;
}

function warmAssetCache(imageAsset?: string) {
  if (!imageAsset || typeof Image === "undefined") return;
  // Inicia o download das duas variantes assim que a URL chega no JSON
  const mainImg = new Image();
  mainImg.decoding = "async";
  mainImg.src = imageAsset;

  const ambientImg = new Image();
  ambientImg.decoding = "async";
  ambientImg.src = `${imageAsset}?preset=ambient`;
}

function persistEntryAsync(entry: LinkMetadata) {
  void linkCache
    .transaction("rw", linkCache.entries, async () => {
      await linkCache.entries.put(entry);
      await linkCache.entries.where("updatedAt").belowOrEqual(Date.now() - SPOTIFY_PREVIEW_TTL)
        .filter(isSpotifyPreview).delete();
      const count = await linkCache.entries.count();
      if (count > PERSISTED_LIMIT) {
        const oldestKeys = await linkCache.entries          .orderBy("updatedAt")
          .limit(count - PERSISTED_LIMIT)
          .primaryKeys();
        await linkCache.entries.bulkDelete(oldestKeys);
      }
    })
    .catch(() => undefined);
}

async function fetchLink(
  url: string,
  cached: LinkMetadata | undefined,
  signal: AbortSignal,
): Promise<LinkMetadata | undefined> {
  const deferRetry = () => {
    if (retryAfter.size >= 200)
      retryAfter.delete(retryAfter.keys().next().value!);
    retryAfter.set(url, Date.now() + 60_000);
  };

  try {
    const spotify = url.startsWith("https://open.spotify.com/");
    if (spotify && spotifyPreviewCooldown > Date.now()) return cached;
    const response = await fetch(
      "/v2/link-preview?url=" + encodeURIComponent(url),
      {
        signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
      },
    );

    if (!response.ok) {
      if (spotify) spotifyCount(response.status === 429 ? "preview.rate_limit" : "preview.error");
      if (spotify && response.status === 429)
        spotifyPreviewCooldown = Math.max(spotifyPreviewCooldown, spotifyRetryAt(response.headers.get("Retry-After")));
      deferRetry();
      return cached;
    }

    const data = (await response.json()) as Omit<
      Partial<LinkMetadata>,
      "image"
    > & {
      image?: string;
    };

    if (
      typeof data.title !== "string" ||
      typeof data.description !== "string" ||
      typeof data.host !== "string"
    ) {
      deferRetry();
      return cached;
    }

    const parseAsset = (value: unknown) =>
      typeof value === "string" && ASSET_PATH_RE.test(value)
        ? value
        : undefined;

    const imageAsset = parseAsset(data.imageAsset);
    const iconAsset = parseAsset(data.iconAsset);

    // Dispara o download das imagens antes mesmo de terminar de processar o resto
    // Spotify views request only the variant actually displayed.
    if (new URL(url).hostname !== "open.spotify.com") warmAssetCache(imageAsset);
    if (iconAsset && new URL(url).hostname !== "open.spotify.com" && typeof Image !== "undefined") {
      // Warm the exact derivatives consumed by activity cards.
      for (const preset of ["favicon", "ambient"]) {
        const asset = new Image();
        asset.decoding = "async";
        asset.src = `${iconAsset}?preset=${preset}`;
      }
    }

    let image = decodePreviewImage(data.image);
    if (!image && !imageAsset) {
      try {
        const thumbnail = await fetch(
          "/v2/link-thumbnail?url=" + encodeURIComponent(url),
          {
            signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
            cache: "no-store",
          },
        );
        if (
          thumbnail.ok &&
          IMAGE_MIME_RE.test(thumbnail.headers.get("content-type") ?? "")
        ) {
          const blob = await thumbnail.blob();
          if (blob.size > 0 && blob.size <= 1_048_576) image = blob;
        }
      } catch {
        console.warn("preview.thumbnail: binary fallback failed");
      }
    }

    if (signal.aborted) return cached;

    const entry: LinkMetadata = {
      url,
      image: image ?? cached?.image,
      imageAsset,
      iconAsset,
      icon: decodePreviewImage(data.icon) ?? cached?.icon,
      version: CURRENT_VERSION,
      title: data.title.slice(0, 240),
      description: data.description.slice(0, 500),
      host: data.host.slice(0, 255),
      updatedAt: Date.now(),
    };

    setMemoryCache(url, entry);
    retryAfter.delete(url);

    // Não bloqueia o retorno para a UI esperando o commit no IndexedDB
    persistEntryAsync(entry);

    return entry;
  } catch {
    if (signal.aborted) return cached;
    if (url.startsWith("https://open.spotify.com/")) spotifyCount("preview.error");
    deferRetry();
    return cached;
  }
}

// Broken image recovery shares the same pool and cooldown as normal previews.
const artworkRecovery = new Map<string, number>();
export async function recoverSpotifyArtwork(href: string) {
  const key = previewKey(href);
  const now = Date.now();
  if (!key.startsWith("https://open.spotify.com/") || !navigator.onLine ||
      spotifyPreviewCooldown > now || (retryAfter.get(key) ?? 0) > now ||
      (artworkRecovery.get(key) ?? 0) > now) return undefined;
  if (artworkRecovery.size >= 200) artworkRecovery.delete(artworkRecovery.keys().next().value!);
  artworkRecovery.set(key, now + 60_000);
  spotifyCount("artwork.recovery");
  return measureAsync("spotify.artwork.recovery", () =>
    loadLink(key, AbortSignal.timeout(15_000), true),
  );
}
