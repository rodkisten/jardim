import { youtubeVideo } from './index';

export type TakeoutActivity = {
  source: 'google_my_activity' | 'youtube_history';
  product: string;
  detail: string;
  title: string;
  url: string;
  observedAt: string;
};

const fallback = 'https://myactivity.google.com/myactivity';

/** Normalize exported JSON locally; never upload the original archive. */
export function parseTakeoutActivity(input: unknown, now = Date.now()): TakeoutActivity | null {
  if (!input || typeof input !== 'object') return null;
  const row = input as Record<string, unknown>;
  if (typeof row.title !== 'string' || typeof row.time !== 'string') return null;
  const time = Date.parse(row.time);
  if (!Number.isFinite(time) || time > now + 300000) return null;
  const products = Array.isArray(row.products) ? row.products : [];
  const product = (products.find((p): p is string => typeof p === 'string' && !!p.trim()) ||
    (typeof row.header === 'string' ? row.header : '')).trim().slice(0, 80);
  const detail = row.title.trim().slice(0, 500);
  if (!product || !detail) return null;
  let url = fallback;
  const raw = typeof row.titleUrl === 'string' ? row.titleUrl : '';
  const video = youtubeVideo(raw);
  if (video) url = video.url;
  else {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
        parsed.search = '';
        parsed.hash = '';
        if (parsed.href.length <= 256) url = parsed.href;
      }
    } catch { /* Missing links are valid for searches. */ }
  }
  const source = product.toLowerCase() === 'youtube' && (video || url === fallback)
    ? 'youtube_history' : 'google_my_activity';
  if (source === 'google_my_activity' && video) url = fallback;
  return { source, product, detail, title: detail.slice(0, 160), url, observedAt: new Date(time).toISOString() };
}

export function parseTakeoutJson(text: string, now = Date.now()) {
  const input: unknown = JSON.parse(text);
  if (!Array.isArray(input)) throw new Error('Expected a Google Takeout activity JSON array');
  const events: TakeoutActivity[] = [];
  let skipped = 0;
  for (const row of input) {
    const event = parseTakeoutActivity(row, now);
    if (event) events.push(event);
    else skipped++;
  }
  return { events, skipped };
}
