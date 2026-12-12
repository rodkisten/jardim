import { stripControlCharacters } from "./sanitize";

export { parseTakeoutJson } from "./takeout";
export {
  parseMediaCsv,
  parseMediaExport,
  parseMediaExportBatch,
} from "./media-csv";
export type { MediaBatchResult, MediaExportRecord } from "./media-csv";

export interface MyActivityRecord {
  readonly day: string;
  readonly time: string;
  readonly product: string;
  readonly detail: string;
  readonly url: string;
  readonly observedAt: string;
  readonly isPotentiallyTruncated: boolean;
}

export interface ExtractionDiagnostics {
  readonly candidateNodesFound: number;
  readonly validRecordsCount: number;
  readonly skippedMalformedCount: number;
  readonly duplicatesRemovedCount: number;
  readonly truncatedRecordsCount: number;
  readonly dateRange: {
    readonly oldestObservedAt: string | null;
    readonly newestObservedAt: string | null;
  };
  readonly isIntegrityValid: boolean;
  readonly warnings: readonly string[];
}

export interface ActivityBatchResult {
  readonly records: readonly MyActivityRecord[];
  readonly diagnostics: ExtractionDiagnostics;
}

const SAFE_MAX_PRODUCT_LEN = 120;
const SAFE_MAX_DETAIL_LEN = 4096;
const SAFE_MAX_URL_LEN = 2048;
const MAX_CARDS_PER_BATCH = 50_000;
const DEFAULT_ACTIVITY_URL = "https://myactivity.google.com/myactivity";

/** Remove caracteres de controle invisíveis e normaliza espaços sem cortar o conteúdo. */
function sanitizeText(raw: string | null | undefined, maxLen: number): string {
  if (!raw) return "";
  return stripControlCharacters(raw)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/** Keep only the canonical video ID; URLs may contain private search, account or playlist data. */
export function youtubeVideo(
  url: string,
): { readonly id: string; readonly url: string } | null {
  if (typeof url !== "string" || url.length > SAFE_MAX_URL_LEN) return null;

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.port
  ) {
    return null;
  }

  const allowedHosts = new Set([
    "www.youtube.com",
    "m.youtube.com",
    "youtube.com",
    "youtu.be",
  ]);
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) return null;

  const id =
    parsed.pathname === "/watch"
      ? parsed.searchParams.get("v")
      : parsed.pathname.match(
          parsed.hostname === "youtu.be"
            ? /^\/([^/]+)\/?$/
            : /^\/(?:shorts|live|embed)\/([^/]+)\/?$/,
        )?.[1];

  if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return null;

  return Object.freeze({
    id,
    url: `https://www.youtube.com/watch?v=${id}`,
  });
}

/** Sanitiza e valida URLs externas evitando open-redirects, credenciais embutidas e truncamento indevido. */
function sanitizeActivityUrl(rawHref: string | null): string {
  if (!rawHref || rawHref.length > SAFE_MAX_URL_LEN)
    return DEFAULT_ACTIVITY_URL;

  try {
    let link = new URL(rawHref.trim(), DEFAULT_ACTIVITY_URL);

    if (
      (link.hostname === "www.google.com" || link.hostname === "google.com") &&
      link.pathname === "/url"
    ) {
      const target = link.searchParams.get("q") || link.searchParams.get("url");
      if (!target || target.length > SAFE_MAX_URL_LEN)
        return DEFAULT_ACTIVITY_URL;
      link = new URL(target);
    }

    if (
      link.protocol !== "https:" ||
      link.username ||
      link.password ||
      link.port
    ) {
      return DEFAULT_ACTIVITY_URL;
    }

    const yt = youtubeVideo(link.href);
    if (yt) return yt.url;

    link.search = "";
    link.hash = "";

    const cleanUrl = `${link.origin}${link.pathname}`;
    return cleanUrl.length <= SAFE_MAX_URL_LEN
      ? cleanUrl
      : DEFAULT_ACTIVITY_URL;
  } catch {
    return DEFAULT_ACTIVITY_URL;
  }
}

/** Extract only visible Google My Activity card metadata, preventing truncated items. */
export function myActivityCard(
  card: Element,
  now = Date.now(),
): MyActivityRecord | null {
  if (
    !card ||
    card.nodeType !== 1 ||
    typeof card.closest !== "function" ||
    typeof card.querySelector !== "function"
  )
    return null;

  const dayContainer = card.closest("[data-date]");
  const day = dayContainer?.getAttribute("data-date")?.trim() || "";
  if (!/^\d{8}$/.test(day)) return null;

  const timeEl = card.querySelector('[jsname="vjl09e"]');
  const productEl = card.querySelector('[jsname="eo0svb"]');
  const detailEl = card.querySelector('[jsname="r4nke"]');

  if (!timeEl || !productEl || !detailEl) return null;

  const match = timeEl.textContent?.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!match) return null;

  const product = sanitizeText(
    productEl.getAttribute("aria-label") || productEl.textContent,
    SAFE_MAX_PRODUCT_LEN,
  );

  const visibleDetail = sanitizeText(detailEl.textContent, SAFE_MAX_DETAIL_LEN);
  const fullLabelDetail = sanitizeText(
    detailEl.getAttribute("aria-label") || detailEl.getAttribute("title"),
    SAFE_MAX_DETAIL_LEN,
  );

  const detail =
    fullLabelDetail.length > visibleDetail.length
      ? fullLabelDetail
      : visibleDetail;

  if (!product || !detail) return null;

  const isPotentiallyTruncated =
    detail.endsWith("...") ||
    detail.endsWith("…") ||
    detail.length >= SAFE_MAX_DETAIL_LEN;

  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(4, 6));
  const date = Number(day.slice(6, 8));
  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  const observed = new Date(year, month - 1, date, hours, minutes, 0, 0);
  if (
    Number.isNaN(observed.getTime()) ||
    observed.getFullYear() !== year ||
    observed.getMonth() !== month - 1 ||
    observed.getDate() !== date ||
    observed.getTime() > now + 300_000
  ) {
    return null;
  }

  const rawHref =
    card.querySelector('[jsname="eLJrl"][href]')?.getAttribute("href") ?? null;
  const url =
    product.toLowerCase() === "youtube"
      ? (Array.from(detailEl.querySelectorAll("a[href]"), (anchor) =>
          sanitizeActivityUrl(anchor.getAttribute("href")),
        ).find((href) => youtubeVideo(href)) ?? sanitizeActivityUrl(rawHref))
      : sanitizeActivityUrl(rawHref);

  return Object.freeze({
    day,
    time: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
    product,
    detail,
    url,
    observedAt: observed.toISOString(),
    isPotentiallyTruncated,
  });
}

function buildRecordFingerprint(record: MyActivityRecord): string {
  return `${record.day}|${record.time}|${record.product}|${record.detail}|${record.url}`;
}

function resolveCardContainer(anchorNode: Element): Element | null {
  const dayBlock = anchorNode.closest("[data-date]");
  if (!dayBlock) return null;

  let current: Element | null = anchorNode.parentElement;
  while (current && current !== dayBlock) {
    const hasTime = current.querySelector('[jsname="vjl09e"]') !== null;
    const hasProduct = current.querySelector('[jsname="eo0svb"]') !== null;
    const hasDetail = current.querySelector('[jsname="r4nke"]') !== null;

    if (hasTime && hasProduct && hasDetail) {
      const detailCount = current.querySelectorAll('[jsname="r4nke"]').length;
      return detailCount === 1 ? current : null;
    }
    current = current.parentElement;
  }

  return null;
}

/** Coleta todos os cartões visíveis sem duplicatas e valida a integridade do lote. */
export function extractAllActivityCards(
  root: Pick<ParentNode, "querySelectorAll"> = document,
  now = Date.now(),
): ActivityBatchResult {
  const warnings: string[] = [];

  if (!root || typeof root.querySelectorAll !== "function") {
    return Object.freeze({
      records: Object.freeze([]),
      diagnostics: Object.freeze({
        candidateNodesFound: 0,
        validRecordsCount: 0,
        skippedMalformedCount: 0,
        duplicatesRemovedCount: 0,
        truncatedRecordsCount: 0,
        dateRange: Object.freeze({
          oldestObservedAt: null,
          newestObservedAt: null,
        }),
        isIntegrityValid: false,
        warnings: Object.freeze(["O nó raiz fornecido é inválido."]),
      }),
    });
  }

  const detailAnchors = Array.from(
    root.querySelectorAll('[data-date] [jsname="r4nke"]'),
  );

  if (detailAnchors.length > MAX_CARDS_PER_BATCH) {
    warnings.push(
      `Limite de segurança atingido: apenas os primeiros ${MAX_CARDS_PER_BATCH} itens foram processados.`,
    );
  }

  const uniqueCardElements = new Set<Element>();
  let unresolvedContainers = 0;

  for (const anchor of detailAnchors.slice(0, MAX_CARDS_PER_BATCH)) {
    const cardEl = resolveCardContainer(anchor);
    if (cardEl) {
      uniqueCardElements.add(cardEl);
    } else {
      unresolvedContainers++;
    }
  }

  const seenFingerprints = new Set<string>();
  const validRecords: MyActivityRecord[] = [];
  let skippedMalformedCount = unresolvedContainers;
  let duplicatesRemovedCount = 0;
  let truncatedRecordsCount = 0;

  for (const cardEl of uniqueCardElements) {
    const parsed = myActivityCard(cardEl, now);
    if (!parsed) {
      skippedMalformedCount++;
      continue;
    }

    const fingerprint = buildRecordFingerprint(parsed);
    if (seenFingerprints.has(fingerprint)) {
      duplicatesRemovedCount++;
      continue;
    }

    seenFingerprints.add(fingerprint);
    if (parsed.isPotentiallyTruncated) {
      truncatedRecordsCount++;
    }
    validRecords.push(parsed);
  }

  validRecords.sort((a, b) => b.observedAt.localeCompare(a.observedAt));

  const totalDayHeaders = root.querySelectorAll("[data-date]").length;

  if (totalDayHeaders > 0 && validRecords.length === 0) {
    warnings.push(
      "Cabeçalhos de data foram encontrados, mas nenhum cartão válido foi extraído. Os seletores jsname podem ter mudado.",
    );
  }

  if (skippedMalformedCount > 0) {
    warnings.push(
      `${skippedMalformedCount} cartão(ões) foram ignorados por estarem incompletos ou ainda carregando no DOM.`,
    );
  }

  if (truncatedRecordsCount > 0) {
    warnings.push(
      `${truncatedRecordsCount} registro(s) possuem sinais de truncamento na origem (reticências ou limite máximo).`,
    );
  }

  const newestObservedAt =
    validRecords.length > 0 ? validRecords[0].observedAt : null;
  const oldestObservedAt =
    validRecords.length > 0
      ? validRecords[validRecords.length - 1].observedAt
      : null;

  const malformedRatio =
    uniqueCardElements.size > 0
      ? skippedMalformedCount / uniqueCardElements.size
      : 0;
  const isIntegrityValid =
    validRecords.length > 0 &&
    malformedRatio < 0.1 &&
    unresolvedContainers === 0;

  return Object.freeze({
    records: Object.freeze(validRecords),
    diagnostics: Object.freeze({
      candidateNodesFound: detailAnchors.length,
      validRecordsCount: validRecords.length,
      skippedMalformedCount,
      duplicatesRemovedCount,
      truncatedRecordsCount,
      dateRange: Object.freeze({
        oldestObservedAt,
        newestObservedAt,
      }),
      isIntegrityValid,
      warnings: Object.freeze(warnings),
    }),
  });
}
