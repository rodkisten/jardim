export { parseTakeoutJson } from './takeout';

/** Keep only the canonical video ID; URLs may contain private search, account or playlist data. */
export function youtubeVideo(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
  if (!['www.youtube.com', 'm.youtube.com', 'youtube.com'].includes(parsed.hostname)) return null;
  const id =
    parsed.pathname === '/watch'
      ? parsed.searchParams.get('v')
      : parsed.pathname.match(/^\/shorts\/([^/]+)$/)?.[1];
  return id && /^[a-zA-Z0-9_-]{11}$/.test(id)
    ? { id, url: `https://www.youtube.com/watch?v=${id}` }
    : null;
}


/** Extract only visible Google My Activity card metadata. No private requests or HTML uploads. */
export function myActivityCard(card: Element, now = Date.now()) {
  const day = card.closest('[data-date]')?.getAttribute('data-date') || '';
  const match = card.querySelector('[jsname="vjl09e"]')?.textContent?.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const product = card.querySelector('[jsname="eo0svb"]')?.textContent?.trim().slice(0, 80) || '';
  const detail = card.querySelector('[jsname="r4nke"]')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 500) || '';
  if (!/^\d{8}$/.test(day) || !match || !product || !detail) return null;
  const year=Number(day.slice(0,4)),month=Number(day.slice(4,6)),date=Number(day.slice(6,8));
  const observed=new Date(year,month-1,date,Number(match[1]),Number(match[2]));
  if (observed.getFullYear() !== year || observed.getMonth() !== month-1 ||
      observed.getDate() !== date || observed.getTime() > now + 300000) return null;
  const raw = card.querySelector('[jsname="eLJrl"][href]')?.getAttribute('href');
  const fallback = 'https://myactivity.google.com/myactivity';
  let url=fallback;
  if (raw) {
    try {
      let link = new URL(raw, fallback);
      if (link.hostname === 'www.google.com' && link.pathname === '/url')
        link = new URL(link.searchParams.get('q') || '');
      if (link.protocol === 'https:' && !link.username && !link.password) {
        link.search='';link.hash='';
        if ((link.origin+link.pathname).length <= 256) url=link.origin+link.pathname;
      }
    } catch { /* Keep the canonical My Activity URL. */ }
  }
  return {day,time:match[0],product,detail,url,observedAt:observed.toISOString()};
}

export { parseMediaCsv, parseMediaExport } from './media-csv';
export type { MediaExportRecord } from './media-csv';
