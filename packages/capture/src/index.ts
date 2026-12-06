export interface MyActivityRecord {
  readonly day: string;
  readonly time: string;
  readonly product: string;
  readonly detail: string;
  readonly url: string;
  readonly observedAt: string;
  readonly isPotentiallyTruncated: boolean;
}

const SAFE_MAX_PRODUCT_LEN = 120;
const SAFE_MAX_DETAIL_LEN = 4096; // Evita cortar pesquisas ou títulos longos, protegendo apenas contra payloads gigantes
const SAFE_MAX_URL_LEN = 2048;    // Padrão seguro de navegadores modernos (evita truncar paths longos)
const DEFAULT_ACTIVITY_URL = 'https://myactivity.google.com/myactivity';

/** Remove caracteres de controle invisíveis e normaliza espaços sem cortar o conteúdo. */
function sanitizeText(raw: string | null | undefined, maxLen: number): string {
  if (!raw) return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '') // Remove caracteres de controle
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/** Keep only the canonical video ID; URLs may contain private search, account or playlist data. */
export function youtubeVideo(url: string): { readonly id: string; readonly url: string } | null {
  if (typeof url !== 'string' || url.length > SAFE_MAX_URL_LEN) return null;

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
    return null;
  }

  const allowedHosts = new Set(['www.youtube.com', 'm.youtube.com', 'youtube.com']);
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) return null;

  const id =
    parsed.pathname === '/watch'
      ? parsed.searchParams.get('v')
      : parsed.pathname.match(/^\/shorts\/([^/]+)$/)?.[1];

  if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) return null;

  return Object.freeze({
    id,
    url: `https://www.youtube.com/watch?v=${id}`,
  });
}

/** Sanitiza e valida URLs externas evitando open-redirects, credenciais embutidas e truncamento indevido. */
function sanitizeActivityUrl(rawHref: string | null): string {
  if (!rawHref || rawHref.length > SAFE_MAX_URL_LEN) return DEFAULT_ACTIVITY_URL;

  try {
    let link = new URL(rawHref.trim(), DEFAULT_ACTIVITY_URL);

    // Desembrulha redirecionamentos do Google (/url?q=...) com validação estrita
    if (
      (link.hostname === 'www.google.com' || link.hostname === 'google.com') &&
      link.pathname === '/url'
    ) {
      const target = link.searchParams.get('q') || link.searchParams.get('url');
      if (!target || target.length > SAFE_MAX_URL_LEN) return DEFAULT_ACTIVITY_URL;
      link = new URL(target);
    }

    // Exige HTTPS puro, sem credenciais ou portas não padrão
    if (link.protocol !== 'https:' || link.username || link.password || link.port) {
      return DEFAULT_ACTIVITY_URL;
    }

    // Se for um vídeo do YouTube, aplica a canonicalização estrita
    const yt = youtubeVideo(link.href);
    if (yt) return yt.url;

    // Remove query strings e hashes (onde ficam tokens de rastreamento/sessão), mantendo o pathname íntegro
    link.search = '';
    link.hash = '';

    const cleanUrl = `${link.origin}${link.pathname}`;
    return cleanUrl.length <= SAFE_MAX_URL_LEN ? cleanUrl : DEFAULT_ACTIVITY_URL;
  } catch {
    return DEFAULT_ACTIVITY_URL;
  }
}

/** Extract only visible Google My Activity card metadata, preventing truncated items. */
export function myActivityCard(card: Element, now = Date.now()): MyActivityRecord | null {
  if (!(card instanceof Element)) return null;

  const dayContainer = card.closest('[data-date]');
  const day = dayContainer?.getAttribute('data-date')?.trim() || '';
  if (!/^\d{8}$/.test(day)) return null;

  const timeEl = card.querySelector('[jsname="vjl09e"]');
  const productEl = card.querySelector('[jsname="eo0svb"]');
  const detailEl = card.querySelector('[jsname="r4nke"]');

  // Garante que o cartão não está parcialmente carregado (lazy/skeleton DOM)
  if (!timeEl || !productEl || !detailEl) return null;

  const match = timeEl.textContent?.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!match) return null;

  const product = sanitizeText(
    productEl.getAttribute('aria-label') || productEl.textContent,
    SAFE_MAX_PRODUCT_LEN
  );

  // Prioriza aria-label ou title caso o texto visível no DOM esteja truncado com "..."
  const visibleDetail = sanitizeText(detailEl.textContent, SAFE_MAX_DETAIL_LEN);
  const fullLabelDetail = sanitizeText(
    detailEl.getAttribute('aria-label') || detailEl.getAttribute('title'),
    SAFE_MAX_DETAIL_LEN
  );

  const detail =
    fullLabelDetail.length > visibleDetail.length ? fullLabelDetail : visibleDetail;

  if (!product || !detail) return null;

  // Sinaliza se o texto veio truncado da própria interface do Google (ex: termina com reticências)
  const isPotentiallyTruncated =
    detail.endsWith('...') ||
    detail.endsWith('…') ||
    detail.length >= SAFE_MAX_DETAIL_LEN;

  // Validação rigorosa de calendário (previne datas inválidas como 20260230)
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

  const rawHref = card.querySelector('[jsname="eLJrl"][href]')?.getAttribute('href') ?? null;
  const url = sanitizeActivityUrl(rawHref);

  return Object.freeze({
    day,
    time: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    product,
    detail,
    url,
    observedAt: observed.toISOString(),
    isPotentiallyTruncated,
  });
}
