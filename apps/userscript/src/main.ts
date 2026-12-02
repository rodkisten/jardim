import { youtubeVideo } from '@rodkisten/jardim-capture';
declare function GM_getValue<T>(key: string, fallback: T): T;
declare function GM_setValue(key: string, value: unknown): void;
declare function GM_listValues(): string[];
declare function GM_deleteValue(key: string): void;
declare function GM_registerMenuCommand(name: string, callback: () => void): void;
declare function GM_xmlhttpRequest(input: {
  method: string;
  url: string;
  headers: Record<string, string>;
  data: string;
  timeout: number;
  onload: (response: { status: number; responseText: string }) => void;
  onerror: () => void;
  ontimeout: () => void;
}): void;
type Capture = { id: string; title: string; url: string; observedAt: string; source?: 'google_my_activity'; product?: string; detail?: string };
const endpoint = 'https://jardim.migos.club/v1/events/batch';
let sending = false;
let retryAt = 0;
let attempts = 0;
let lastPage = '';
function queue(): Capture[] {
  return GM_listValues()
    .filter((key) => key.startsWith('jardim.event.'))
    .map((key) => GM_getValue<Capture>(key, null!))
    .filter(Boolean)
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
}
function status(message: string) {
  GM_setValue('jardim.status', message);
}
GM_registerMenuCommand('Jardim · conectar dispositivo', () => {
  const token = prompt('Crie um dispositivo no Jardim e cole o token de captura aqui:');
  if (token === null) return;
  if (!/^[a-f0-9]{64}$/.test(token.trim())) {
    alert('Token inválido.');
    return;
  }
  GM_setValue('jardim.token', token.trim());
  GM_setValue('jardim.enabled', true);
  retryAt = 0;
  observe();
  void flush();
});
GM_registerMenuCommand('Jardim · ativar/pausar captura', () => {
  const enabled = !GM_getValue('jardim.enabled', false);
  GM_setValue('jardim.enabled', enabled);
  alert(
    enabled
      ? 'Captura ativada no YouTube e Google My Activity.'
      : 'Captura pausada. A fila foi preservada.',
  );
  if (enabled) {
    observe();
    void flush();
  }
});
GM_registerMenuCommand('Jardim · fila e reenviar', () => {
  alert(`${queue().length} atividade(s) na fila. ${GM_getValue('jardim.status', '')}`);
  retryAt = 0;
  void flush();
});

// Google My Activity uses Wiz cards and recycles DOM nodes during scrolling.
// Do not inspect hidden Google requests or scrape account credentials.
const activityFallback = 'https://myactivity.google.com/myactivity';
function activityUrl(raw: string) {
  try {
    let url = new URL(raw, location.href);
    if (url.hostname === 'www.google.com' && url.pathname === '/url')
      url = new URL(url.searchParams.get('q') || '');
    if (url.protocol !== 'https:' || url.username || url.password) return activityFallback;
    url.search = '';
    url.hash = '';
    const clean = url.origin + url.pathname;
    return clean.length <= 256 ? clean : activityFallback;
  } catch { return activityFallback; }
}
async function activityId(parts: string[]) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(parts))));
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
let activityScanning = false;
let activityRescan = false;
async function scanMyActivity() {
  if (location.hostname !== 'myactivity.google.com' || !GM_getValue('jardim.enabled', false)) return;
  if (activityScanning) { activityRescan = true; return; }
  activityScanning = true;
  try {
    do {
      activityRescan = false;
      for (const card of document.querySelectorAll<HTMLElement>('[jsname="MFYZYe"][role="listitem"]')) {
        if (!GM_getValue('jardim.enabled', false)) break;
        if (queue().length >= 1000) { status('Fila cheia; sincronize para continuar.'); break; }
        const day = card.closest<HTMLElement>('[data-date]')?.dataset.date || '';
        const time = card.querySelector('[jsname="vjl09e"]')?.textContent?.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
        const product = card.querySelector('[jsname="eo0svb"]')?.textContent?.trim().slice(0, 80) || '';
        const detail = card.querySelector('[jsname="r4nke"]')?.textContent?.replace(/\s+/g,' ').trim().slice(0,500) || '';
        if (!/^\d{8}$/.test(day) || !time || !product || !detail) continue;
        const year = Number(day.slice(0,4)), month = Number(day.slice(4,6)), date = Number(day.slice(6,8));
        const observed = new Date(year, month-1, date, Number(time[1]), Number(time[2]));
        if (observed.getFullYear() !== year || observed.getMonth() !== month-1 ||
          observed.getDate() !== date || observed.getTime() > Date.now() + 300000) continue;
        const link = card.querySelector<HTMLAnchorElement>('[jsname="eLJrl"][href]');
        const url = link ? activityUrl(link.href) : activityFallback;
        const id = await activityId([day,time[0],product,detail,url]);
        const seenKey = 'jardim.activity.seen.' + day;
        const seen = GM_getValue<string[]>(seenKey, []);
        if (seen.includes(id) || GM_getValue<Capture | null>('jardim.event.'+id,null)) continue;
        const event: Capture = {id,title:detail.slice(0,160),observedAt:observed.toISOString(),
          url,source:'google_my_activity',product,detail};
        GM_setValue('jardim.event.'+id,event);
        GM_setValue(seenKey,[...seen,id].slice(-20000));
      }
    } while (activityRescan && GM_getValue('jardim.enabled', false));
  } catch(error) {
    status(error instanceof Error ? error.message : 'Falha ao capturar atividade');
  } finally {
    activityScanning = false;
    void flush();
  }
}

function observe() {
  if (!GM_getValue('jardim.enabled', false)) return;
  if (location.hostname === 'myactivity.google.com') { void scanMyActivity(); return; }
  const video = youtubeVideo(location.href);
  if (!video) {
    lastPage = '';
    return;
  }
  // SPA navigation is observed, never the global browser history or hidden account requests.
  if (lastPage === video.id) return;
  const items = queue();
  if (items.length >= 1000) {
    status('Fila cheia; conecte para sincronizar.');
    return;
  }
  const title =
    (document.querySelector('h1')?.textContent || document.title)
      .replace(/\s*- YouTube$/, '')
      .trim()
      .slice(0, 160) || 'Vídeo do YouTube';
  const event: Capture = {
    id: crypto.randomUUID(),
    title,
    url: video.url,
    observedAt: new Date().toISOString(),
  };
  // Persist before sending. Closing the page must not lose or renumber an unacknowledged event.
  GM_setValue('jardim.event.' + event.id, event);
  lastPage = video.id;
  void flush();
}
async function flush() {
  if (sending || Date.now() < retryAt || !GM_getValue('jardim.enabled', false)) return;
  const token = GM_getValue('jardim.token', '');
  if (!token || !queue().length) return;
  sending = true;
  try {
    while (queue().length && GM_getValue('jardim.enabled', false)) {
      const batch = queue().slice(0, 25);
      const response = await new Promise<{ status: number; responseText: string }>(
        (resolve, reject) =>
          GM_xmlhttpRequest({
            method: 'POST',
            url: endpoint,
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            data: JSON.stringify({ events: batch }),
            timeout: 20000,
            onload: resolve,
            onerror: () => reject(Error('Sem conexão')),
            ontimeout: () => reject(Error('Tempo esgotado')),
          }),
      );
      if (response.status !== 200)
        throw Error(
          response.status === 401
            ? 'Reconecte o dispositivo. A fila continua salva.'
            : `Servidor: ${response.status}`,
        );
      const result = JSON.parse(response.responseText) as { acknowledged: unknown };
      const ids = new Set(batch.map((event) => event.id));
      if (
        !Array.isArray(result.acknowledged) ||
        result.acknowledged.length !== batch.length ||
        new Set(result.acknowledged).size !== batch.length ||
        result.acknowledged.some((id) => !ids.has(id))
      )
        throw Error('Confirmação inválida.');
      const accepted = new Set(result.acknowledged);
      // Each event has its own immutable key so concurrent tabs cannot overwrite each other's queue.
      for (const id of accepted) GM_deleteValue('jardim.event.' + id);
    }
    attempts = 0;
    retryAt = 0;
    status('Tudo sincronizado.');
  } catch (error) {
    attempts++;
    retryAt =
      Date.now() +
      Math.min(300000, 1000 * 2 ** Math.min(attempts, 9)) * (0.8 + Math.random() * 0.4);
    status(error instanceof Error ? error.message : 'Falha ao enviar.');
  } finally {
    sending = false;
  }
}
window.addEventListener('online', () => void flush());
document.addEventListener('yt-navigate-finish', () => setTimeout(observe, 1000));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    observe();
    void flush();
  }
});
setInterval(() => {
  observe();
  void flush();
}, 30000);
if (location.hostname === 'myactivity.google.com') {
  const connect = () => {
    new MutationObserver(() => { void scanMyActivity(); }).observe(document.body,{childList:true,subtree:true});
  };
  if (document.body) connect();
  else document.addEventListener('DOMContentLoaded',connect,{once:true});
}
setTimeout(observe, 1500);
void flush();
