import { stripControlCharacters } from "./sanitize";
import { youtubeVideo } from "./index";

export type TakeoutActivity = {
  readonly source: "google_my_activity" | "youtube_history";
  readonly product: string;
  readonly detail: string;
  readonly title: string;
  readonly url: string;
  readonly observedAt: string;
  readonly isPotentiallyTruncated: boolean;
};

export interface TakeoutBatchResult {
  readonly events: readonly TakeoutActivity[];
  readonly skipped: number;
  readonly duplicates: number;
  readonly truncated: number;
  readonly isIntegrityValid: boolean;
  readonly warnings: readonly string[];
}

const FALLBACK_URL = "https://myactivity.google.com/myactivity";
const SAFE_MAX_PRODUCT_LEN = 120;
const SAFE_MAX_DETAIL_LEN = 4096;
const SAFE_MAX_TITLE_LEN = 250;
const SAFE_MAX_URL_LEN = 2048;
const MAX_TAKEOUT_ITEMS = 250_000;

/** Remove caracteres de controle invisíveis e normaliza espaços sem truncar conteúdo válido. */
function sanitizeText(raw: string, maxLen: number): string {
  return stripControlCharacters(raw)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/** Cria um título resumido sem cortar palavras abruptamente no meio, quando possível. */
function buildCleanTitle(detail: string, maxLen: number): string {
  if (detail.length <= maxLen) return detail;
  const sliced = detail.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return (
    lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced
  ).trim();
}

/** Sanitiza URLs do Takeout preservando o caminho completo e bloqueando redirecionamentos inseguros. */
function sanitizeTakeoutUrl(rawUrl: string): {
  url: string;
  isYoutubeVideo: boolean;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > SAFE_MAX_URL_LEN) {
    return { url: FALLBACK_URL, isYoutubeVideo: false };
  }

  const video = youtubeVideo(trimmed);
  if (video) {
    return { url: video.url, isYoutubeVideo: true };
  }

  try {
    let parsed = new URL(trimmed);

    // Desembrulha links encapsulados em google.com/url?q=...
    if (
      (parsed.hostname === "www.google.com" ||
        parsed.hostname === "google.com") &&
      parsed.pathname === "/url"
    ) {
      const target =
        parsed.searchParams.get("q") || parsed.searchParams.get("url");
      if (!target || target.length > SAFE_MAX_URL_LEN) {
        return { url: FALLBACK_URL, isYoutubeVideo: false };
      }
      const unwrappedVideo = youtubeVideo(target);
      if (unwrappedVideo) {
        return { url: unwrappedVideo.url, isYoutubeVideo: true };
      }
      parsed = new URL(target);
    }

    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.port
    ) {
      return { url: FALLBACK_URL, isYoutubeVideo: false };
    }

    parsed.search = "";
    parsed.hash = "";

    const cleanHref = `${parsed.origin}${parsed.pathname}`;
    if (cleanHref.length <= SAFE_MAX_URL_LEN) {
      return { url: cleanHref, isYoutubeVideo: false };
    }
  } catch {
    /* Links ausentes ou relativos são válidos para buscas sem clique. */
  }

  return { url: FALLBACK_URL, isYoutubeVideo: false };
}

/** Normalize exported JSON locally; never upload the original archive. */
export function parseTakeoutActivity(
  input: unknown,
  now = Date.now(),
): TakeoutActivity | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const row = input as Record<string, unknown>;

  if (typeof row.title !== "string" || typeof row.time !== "string")
    return null;

  const time = Date.parse(row.time);
  if (!Number.isFinite(time) || time > now + 300_000) return null;

  const products = Array.isArray(row.products) ? row.products : [];
  const rawProduct =
    products.find(
      (p): p is string => typeof p === "string" && p.trim().length > 0,
    ) || (typeof row.header === "string" ? row.header : "");

  const product = sanitizeText(rawProduct, SAFE_MAX_PRODUCT_LEN);
  const detail = sanitizeText(row.title, SAFE_MAX_DETAIL_LEN);

  if (!product || !detail) return null;

  const isPotentiallyTruncated =
    detail.endsWith("...") ||
    detail.endsWith("…") ||
    detail.length >= SAFE_MAX_DETAIL_LEN;

  const rawUrl = typeof row.titleUrl === "string" ? row.titleUrl : "";
  const { url: sanitizedUrl, isYoutubeVideo } = sanitizeTakeoutUrl(rawUrl);

  const isYoutubeProduct = product.toLowerCase() === "youtube";
  const source: TakeoutActivity["source"] =
    isYoutubeProduct && (isYoutubeVideo || sanitizedUrl === FALLBACK_URL)
      ? "youtube_history"
      : "google_my_activity";

  // Se o registro não for do produto YouTube, evita associar um ID de vídeo direto
  const finalUrl =
    source === "google_my_activity" && isYoutubeVideo
      ? FALLBACK_URL
      : sanitizedUrl;

  const observedAt = new Date(time).toISOString();

  return Object.freeze({
    source,
    product,
    detail,
    title: buildCleanTitle(detail, SAFE_MAX_TITLE_LEN),
    url: finalUrl,
    observedAt,
    isPotentiallyTruncated,
  });
}

/** Faz parse seguro do JSON do Google Takeout com proteção contra prototype pollution e deduplicação. */
export function parseTakeoutJson(
  text: string,
  now = Date.now(),
): TakeoutBatchResult {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Expected a non-empty Google Takeout JSON string");
  }

  const input: unknown = JSON.parse(text, (key, value) => {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      return undefined;
    }
    return value;
  });

  if (!Array.isArray(input)) {
    throw new Error("Expected a Google Takeout activity JSON array");
  }

  const warnings: string[] = [];
  if (input.length > MAX_TAKEOUT_ITEMS) {
    warnings.push(
      `Limite de segurança atingido: apenas os primeiros ${MAX_TAKEOUT_ITEMS} registros foram processados.`,
    );
  }

  const events: TakeoutActivity[] = [];
  const seenFingerprints = new Set<string>();
  let skipped = 0;
  let duplicates = 0;
  let truncated = 0;

  for (const row of input.slice(0, MAX_TAKEOUT_ITEMS)) {
    const event = parseTakeoutActivity(row, now);
    if (!event) {
      skipped++;
      continue;
    }

    const fingerprint = `${event.observedAt}|${event.source}|${event.product}|${event.detail}|${event.url}`;
    if (seenFingerprints.has(fingerprint)) {
      duplicates++;
      continue;
    }

    seenFingerprints.add(fingerprint);
    if (event.isPotentiallyTruncated) {
      truncated++;
    }
    events.push(event);
  }

  events.sort((a, b) => b.observedAt.localeCompare(a.observedAt));

  if (skipped > 0) {
    warnings.push(
      `${skipped} item(ns) ignorado(s) por estarem malformados ou sem data/título.`,
    );
  }
  if (truncated > 0) {
    warnings.push(
      `${truncated} item(ns) já vieram truncados na exportação do Takeout.`,
    );
  }

  const skipRatio =
    input.length > 0 ? skipped / Math.min(input.length, MAX_TAKEOUT_ITEMS) : 0;
  const isIntegrityValid = events.length > 0 && skipRatio < 0.1;

  return Object.freeze({
    events: Object.freeze(events),
    skipped,
    duplicates,
    truncated,
    isIntegrityValid,
    warnings: Object.freeze(warnings),
  });
}
