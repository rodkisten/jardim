import {
  youtubeVideo,
  extractAllActivityCards,
  parseTakeoutJson,
  parseMediaExportBatch,
  type MediaBatchResult,
} from '@rodkisten/jardim-capture';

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

type Capture = {
  id: string;
  title: string;
  url: string;
  observedAt: string;
  source?: 'google_my_activity' | 'youtube_history' | 'imdb' | 'netflix';
  product?: string;
  detail?: string;
  isPotentiallyTruncated?: boolean;
  mediaMetadata?: MediaBatchResult['records'][number]['metadata'];
};

const endpoint = 'https://jardim.migos.club/v1/events/batch';
const MAX_SAFE_TITLE_LEN = 250;
const MAX_QUEUE_SIZE = 1000;
const FLUSH_THRESHOLD = 900;

let sending = false;
let lastRequestBody = '';
let lastResponseBody = '';
let lastResponseStatus: number | null = null;
let retryAt = 0;
let attempts = 0;
let lastPage = '';

/** Gera título limpo sem cortar palavras no meio quando ultrapassa o limite seguro. */
function buildCleanTitle(text: string, maxLen = MAX_SAFE_TITLE_LEN): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim();
}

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

function connectDevice() {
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
}
GM_registerMenuCommand('Jardim · conectar dispositivo', connectDevice);

function toggleCapture() {
  const enabled = !GM_getValue('jardim.enabled', false);
  GM_setValue('jardim.enabled', enabled);
  alert(
    enabled
      ? 'Captura ativada no YouTube, Google My Activity, IMDb e Netflix.'
      : 'Captura pausada. A fila foi preservada.',
  );
  if (!enabled) stopHistoricalImport('Captura pausada.');
  if (enabled) {
    observe();
    void flush();
  }
}
GM_registerMenuCommand('Jardim · ativar/pausar captura', toggleCapture);

GM_registerMenuCommand('Jardim · fila e reenviar', () => {
  alert(`${queue().length} atividade(s) na fila. ${GM_getValue('jardim.status', '')}`);
  retryAt = 0;
  void flush();
});

let fileImporting: 'json' | 'csv' | null = null;

function pickTakeout() {
  if (!GM_getValue('jardim.enabled', false) || !GM_getValue('jardim.token', '')) {
    alert('Conecte e ative a captura primeiro.');
    return;
  }
  if (fileImporting) return;
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.multiple = true;
  picker.addEventListener(
    'change',
    () => {
      const files = Array.from(picker.files || []);
      void importTakeoutFiles(files);
    },
    { once: true },
  );
  picker.click();
}
GM_registerMenuCommand('Jardim · importar Google Takeout (JSON)', pickTakeout);

async function importTakeoutFiles(files: File[]) {
  if (fileImporting || files.length === 0) return;
  fileImporting = 'json';
  let added = 0;
  let skipped = 0;
  let truncatedCount = 0;

  try {
    for (const file of files) {
      if (file.size > 32 * 1024 * 1024) throw new Error(`Arquivo "${file.name}" acima de 32 MiB.`);
      const result = parseTakeoutJson(await file.text());
      skipped += result.skipped + result.duplicates;
      truncatedCount += result.truncated;

      for (const event of result.events) {
        if (!GM_getValue('jardim.enabled', false)) throw new Error('Importação pausada.');
        const id = await activityId([event.observedAt, event.product, event.detail, event.url]);
        const key = 'jardim.event.' + id;
        if (GM_getValue<Capture | null>(key, null)) {
          skipped++;
          continue;
        }
        if (queue().length >= FLUSH_THRESHOLD) {
          await flush();
          if (queue().length >= FLUSH_THRESHOLD) {
            throw new Error('Fila cheia. Reconecte e selecione novamente os arquivos.');
          }
        }
        GM_setValue(key, { ...event, id });
        added++;
        if (added % 100 === 0) await flush();
      }
    }
    await flush();
    const truncNote = truncatedCount > 0 ? ` (${truncatedCount} truncados na origem)` : '';
    status(
      `Takeout: ${added} registros enfileirados; ${skipped} ignorados/duplicados${truncNote}.`,
    );
  } catch (error) {
    status(
      `Takeout: ${added} registros preservados. ${error instanceof Error ? error.message : 'Falha'}`,
    );
  } finally {
    fileImporting = null;
    alert(GM_getValue('jardim.status', ''));
  }
}

function pickMediaCsv() {
  if (!GM_getValue('jardim.enabled', false) || !GM_getValue('jardim.token', '')) {
    alert('Conecte e ative a captura primeiro.');
    return;
  }
  if (fileImporting) return;
  const provider = location.hostname.endsWith('netflix.com') ? 'netflix' : 'imdb';
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.csv,text/csv';
  picker.multiple = true;
  picker.addEventListener(
    'change',
    () => {
      void importMediaFiles(Array.from(picker.files || []), provider);
    },
    { once: true },
  );
  picker.click();
}

async function importMediaFiles(files: File[], provider: 'imdb' | 'netflix') {
  if (fileImporting || files.length === 0) return;
  fileImporting = 'csv';
  let added = 0;
  let skipped = 0;
  let truncatedCount = 0;

  try {
    for (const file of files) {
      if (file.size > 32 * 1024 * 1024) throw new Error(`Arquivo "${file.name}" acima de 32 MiB.`);
      const batch = parseMediaExportBatch(await file.text(), provider);
      skipped += batch.skipped + batch.duplicates;
      truncatedCount += batch.truncated;

      for (const record of batch.records) {
        if (!GM_getValue('jardim.enabled', false)) throw new Error('Importação pausada.');
        const product = provider === 'imdb' ? 'IMDb' : 'Netflix';
        const detail = record.title + (record.rating ? ` · ${record.rating}/10` : '');
        const url = record.externalId
          ? `https://www.imdb.com/title/${record.externalId}/`
          : 'https://www.netflix.com/viewingactivity';
        const id = await activityId([provider, record.kind, record.observedAt, detail, url]);

        if (GM_getValue<Capture | null>('jardim.event.' + id, null)) {
          skipped++;
          continue;
        }
        if (queue().length >= FLUSH_THRESHOLD) {
          await flush();
          if (queue().length >= FLUSH_THRESHOLD) {
            throw new Error('Fila cheia. Registros anteriores preservados.');
          }
        }
        const event: Capture = {
          id,
          source: provider,
          title: buildCleanTitle(record.title),
          observedAt: record.observedAt,
          product,
          detail,
          url,
          isPotentiallyTruncated: record.isPotentiallyTruncated,
          ...(record.metadata ? { mediaMetadata: record.metadata } : {}),
        };
        GM_setValue('jardim.event.' + id, event);
        added++;
        if (added % 100 === 0) await flush();
      }
    }
    const truncNote = truncatedCount > 0 ? ` (${truncatedCount} possivelmente truncados)` : '';
    status(
      `${added} registros de mídia enfileirados; ${skipped} ignorados/duplicados${truncNote}.`,
    );
    await flush();
  } catch (error) {
    status(error instanceof Error ? error.message : 'Falha na importação CSV');
  } finally {
    fileImporting = null;
    alert(GM_getValue('jardim.status', ''));
  }
}
GM_registerMenuCommand('Jardim · importar CSV IMDb/Netflix', pickMediaCsv);

type ImportState = {
  running: boolean;
  scanned: number;
  queued: number;
  samePosition: number;
  lastHeight: number;
  startedAt: number;
};
const importStateKey = 'jardim.myactivity.import';

function importState(): ImportState {
  return GM_getValue<ImportState>(importStateKey, {
    running: false,
    scanned: 0,
    queued: 0,
    samePosition: 0,
    lastHeight: 0,
    startedAt: 0,
  });
}

function importStatus() {
  const state = importState();
  return `Importação ${state.running ? 'em execução' : 'pausada'}: ${state.scanned} cards observados, ${state.queued} novos na fila, ${queue().length} pendentes. ${GM_getValue('jardim.status', '')}`;
}

let importTimer: ReturnType<typeof setTimeout> | null = null;
function stopHistoricalImport(reason = 'Importação pausada') {
  if (importTimer) clearTimeout(importTimer);
  importTimer = null;
  GM_setValue(importStateKey, { ...importState(), running: false });
  status(reason);
}

function scheduleHistoricalImport() {
  if (importTimer) clearTimeout(importTimer);
  importTimer = setTimeout(() => {
    void importNextPage();
  }, 1100);
}

async function importNextPage() {
  if (
    location.hostname !== 'myactivity.google.com' ||
    !GM_getValue('jardim.enabled', false) ||
    !importState().running
  ) {
    return;
  }
  if (document.visibilityState !== 'visible') {
    scheduleHistoricalImport();
    return;
  }
  await scanMyActivity();
  await flush();
  if (!importState().running) return;
  if (queue().length >= FLUSH_THRESHOLD) {
    stopHistoricalImport('Fila próxima do limite. Sincronize e retome a importação.');
    return;
  }
  const root = document.scrollingElement || document.documentElement;
  const previous = importState();
  const position = root.scrollTop;
  const before = root.scrollHeight;
  root.scrollTo({ top: before, behavior: 'instant' });
  const stuck = position >= before - root.clientHeight - 8 && previous.lastHeight === before;
  const samePosition = stuck ? previous.samePosition + 1 : 0;
  GM_setValue(importStateKey, { ...previous, lastHeight: before, samePosition });
  if (samePosition >= 12) {
    stopHistoricalImport('Fim do conteúdo carregável. Verifique se há mais páginas ou filtros.');
    return;
  }
  scheduleHistoricalImport();
}

function startHistoricalImport() {
  if (location.hostname !== 'myactivity.google.com') {
    alert('Abra https://myactivity.google.com/myactivity para importar o histórico.');
    return;
  }
  if (!GM_getValue('jardim.enabled', false)) {
    alert('Ative a captura e conecte um dispositivo antes de importar.');
    return;
  }
  GM_setValue(importStateKey, {
    ...importState(),
    running: true,
    samePosition: 0,
    startedAt: Date.now(),
  });
  scheduleHistoricalImport();
}
GM_registerMenuCommand('Jardim · importar histórico visível + rolagem', startHistoricalImport);
GM_registerMenuCommand('Jardim · pausar importação', () => {
  stopHistoricalImport();
});
GM_registerMenuCommand('Jardim · progresso da importação', () => {
  alert(importStatus());
});

async function activityId(parts: string[]) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(parts))),
  );
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

let activityScanning = false;
let activityRescan = false;

async function scanMyActivity() {
  if (location.hostname !== 'myactivity.google.com' || !GM_getValue('jardim.enabled', false)) {
    return;
  }
  if (activityScanning) {
    activityRescan = true;
    return;
  }
  activityScanning = true;
  try {
    do {
      activityRescan = false;
      let queued = queue().length;
      let newlyQueued = 0;

      // Usa a extração em lote com resolução dinâmica de contêiner, deduplicação e diagnósticos
      const batch = extractAllActivityCards(document);

      if (batch.diagnostics.warnings.length > 0 && batch.records.length === 0) {
        status(batch.diagnostics.warnings[0]);
      }

      for (const parsed of batch.records) {
        if (!GM_getValue('jardim.enabled', false)) break;
        if (queued >= MAX_QUEUE_SIZE) {
          status('Fila cheia; sincronize para continuar.');
          break;
        }

        const { day, time, product, detail, url, observedAt, isPotentiallyTruncated } = parsed;
        const id = await activityId([day, time, product, detail, url]);
        const seenKey = 'jardim.activity.seen.' + day;
        const seen = GM_getValue<string[]>(seenKey, []);

        if (seen.includes(id) || GM_getValue<Capture | null>('jardim.event.' + id, null)) continue;

        const event: Capture = {
          id,
          title: buildCleanTitle(detail),
          observedAt,
          url,
          source: 'google_my_activity',
          product,
          detail,
          isPotentiallyTruncated,
        };
        GM_setValue('jardim.event.' + id, event);
        queued++;
        newlyQueued++;
        GM_setValue(seenKey, [...seen, id].slice(-20000));
      }

      if (importState().running) {
        const current = importState();
        GM_setValue(importStateKey, {
          ...current,
          scanned: current.scanned + batch.diagnostics.validRecordsCount,
          queued: current.queued + newlyQueued,
        });
      }
    } while (activityRescan && GM_getValue('jardim.enabled', false));
  } catch (error) {
    status(error instanceof Error ? error.message : 'Falha ao capturar atividade');
  } finally {
    activityScanning = false;
    void flush();
  }
}

let netflixSession = '';
function observeNetflix() {
  const match = location.pathname.match(/^\/watch\/(\d+)$/);
  if (!match) {
    netflixSession = '';
    return;
  }
  const video = document.querySelector('video');
  if (!video || video.paused || video.ended || video.currentTime < 30) return;
  const watchId = match[1];
  if (netflixSession === watchId || queue().length >= MAX_QUEUE_SIZE) return;
  const rawTitle =
    document.querySelector('[data-uia="video-title"]')?.textContent || document.title;
  const title = buildCleanTitle(rawTitle);
  if (!title || /^Netflix$/i.test(title)) return;
  const event: Capture = {
    id: crypto.randomUUID(),
    source: 'netflix',
    product: 'Netflix',
    title,
    detail: rawTitle.replace(/\s+/g, ' ').trim(),
    observedAt: new Date().toISOString(),
    url: 'https://www.netflix.com/watch/' + watchId,
  };
  GM_setValue('jardim.event.' + event.id, event);
  netflixSession = watchId;
  void flush();
}

function observe() {
  if (!GM_getValue('jardim.enabled', false)) return;
  if (location.hostname === 'myactivity.google.com') {
    void scanMyActivity();
    return;
  }
  if (location.hostname === 'www.netflix.com') {
    observeNetflix();
    return;
  }
  const video = youtubeVideo(location.href);
  if (!video) {
    lastPage = '';
    return;
  }
  if (lastPage === video.id) return;
  if (queue().length >= MAX_QUEUE_SIZE) {
    status('Fila cheia; conecte para sincronizar.');
    return;
  }
  const rawTitle = (document.querySelector('h1')?.textContent || document.title).replace(
    /\s*- YouTube$/,
    '',
  );
  const title = buildCleanTitle(rawTitle) || 'Vídeo do YouTube';
  const event: Capture = {
    id: crypto.randomUUID(),
    title,
    detail: rawTitle.replace(/\s+/g, ' ').trim() || title,
    url: video.url,
    observedAt: new Date().toISOString(),
  };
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
      lastRequestBody = JSON.stringify({ events: batch });
      lastResponseBody = '';
      lastResponseStatus = null;
      const response = await new Promise<{ status: number; responseText: string }>(
        (resolve, reject) =>
          GM_xmlhttpRequest({
            method: 'POST',
            url: endpoint,
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            data: lastRequestBody,
            timeout: 20000,
            onload: resolve,
            onerror: () => reject(Error('Sem conexão')),
            ontimeout: () => reject(Error('Tempo esgotado')),
          }),
      );
      lastResponseStatus = response.status;
      lastResponseBody = response.responseText;
      if (response.status !== 200) {
        throw Error(
          response.status === 401
            ? 'Reconecte o dispositivo. A fila continua salva.'
            : `Servidor: ${response.status}`,
        );
      }
      const result = JSON.parse(response.responseText) as { acknowledged: unknown };
      const ids = new Set(batch.map((event) => event.id));
      if (
        !Array.isArray(result.acknowledged) ||
        new Set(result.acknowledged).size !== result.acknowledged.length ||
        result.acknowledged.some((id) => !ids.has(id))
      ) {
        throw Error('Confirmação inválida.');
      }
      const accepted = new Set(result.acknowledged);
      for (const id of accepted) GM_deleteValue('jardim.event.' + id);
      GM_setValue('jardim.ackCount', GM_getValue('jardim.ackCount', 0) + accepted.size);
      if (accepted.size) GM_setValue('jardim.lastSync', new Date().toISOString());
      if (accepted.size !== batch.length) {
        throw Error(
          `Confirmação parcial: ${accepted.size}/${batch.length}. Pendentes preservados.`,
        );
      }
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
  let mutationTimer: ReturnType<typeof setTimeout> | null = null;
  const connect = () => {
    new MutationObserver(() => {
      if (mutationTimer) clearTimeout(mutationTimer);
      mutationTimer = setTimeout(() => {
        void scanMyActivity();
      }, 300);
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) connect();
  else document.addEventListener('DOMContentLoaded', connect, { once: true });
}

function mountCaptureDock() {
  const host = document.createElement('div');
  host.id = 'jardim-capture-dock';
  host.style.cssText =
    'all:initial!important;position:fixed!important;left:12px!important;bottom:calc(24px + env(safe-area-inset-bottom))!important;z-index:2147483647!important;display:block!important;';
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>
  *{box-sizing:border-box} button{font:inherit;color:inherit;background:#262623;border:1px solid #41413d;border-radius:8px;padding:10px;cursor:pointer} button:disabled{opacity:.45}
  .fab{background:#f4ce54;color:#171711;font:600 13px system-ui;border:0;border-radius:24px;padding:12px 16px}
  section{width:min(340px,calc(100vw - 24px));max-height:65dvh;overflow:auto;background:#191918;color:#f4f4ef;border:1px solid #42423d;border-radius:14px;padding:14px;margin-bottom:8px;box-shadow:0 8px 32px #0009;font:13px/1.5 system-ui}
  [hidden]{display:none!important} small{color:#aaa} .actions{display:grid;grid-template-columns:1fr 1fr;gap:6px} p{overflow-wrap:anywhere} .status{color:#f4ce54}
  </style><section hidden><strong>Jardim · Captura</strong> <small>v0.5.1</small><p class="status" role="status"></p><p id="metrics"></p><p id="sync"></p><p id="message"></p><div class="actions"><button id="connect">Conectar</button><button id="toggle">Ativar</button><button id="start">Importar histórico</button><button id="stop">Pausar importação</button><button id="takeout">Importar JSON</button><button id="media">Importar CSV</button><button id="retry">Sincronizar</button><button id="payload">Ver payload</button></div><div id="debug" hidden><p><strong>Último POST /v1/events/batch</strong></p><small>Dados privados. Nenhum token é exibido.</small><pre id="request" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto;background:#111;padding:8px;font:11px monospace"></pre><p id="http"></p><pre id="response" style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;background:#111;padding:8px;font:11px monospace"></pre><button id="copy">Copiar payload</button></div></section><button class="fab" aria-expanded="false">Jardim</button>`;
  const panel = shadow.querySelector('section')!;
  const fab = shadow.querySelector<HTMLButtonElement>('.fab')!;
  const button = (id: string) => shadow.querySelector<HTMLButtonElement>('#' + id)!;
  const set = (id: string, value: string) => {
    const node = shadow.querySelector(id)!;
    if (node.textContent !== value) node.textContent = value;
  };

  function render() {
    const connected = Boolean(GM_getValue('jardim.token', ''));
    const enabled = GM_getValue('jardim.enabled', false);
    const state = importState();
    const pending = GM_listValues().filter((key) => key.startsWith('jardim.event.')).length;
    set(
      '.status',
      !connected
        ? 'Dispositivo não conectado'
        : !enabled
          ? 'Captura pausada'
          : sending
            ? 'Enviando atividades'
            : state.running
              ? 'Importando histórico'
              : fileImporting === 'json'
                ? 'Importando JSON'
                : fileImporting === 'csv'
                  ? 'Importando CSV'
                  : 'Captura ativa',
    );
    set('.fab', 'Jardim' + (pending ? ' · ' + pending : ''));
    set(
      '#metrics',
      pending +
        ' na fila · ' +
        GM_getValue('jardim.ackCount', 0) +
        ' confirmados · ' +
        state.scanned +
        ' observações de cards · ' +
        state.queued +
        ' novos na importação',
    );
    const last = GM_getValue('jardim.lastSync', '');
    set(
      '#sync',
      last
        ? 'Última confirmação: ' + new Date(last).toLocaleString()
        : 'Nenhum envio confirmado nesta sessão.',
    );
    set('#message', GM_getValue('jardim.status', ''));
    button('toggle').textContent = enabled ? 'Pausar captura' : 'Ativar captura';
    button('start').disabled =
      !connected || !enabled || state.running || location.hostname !== 'myactivity.google.com';
    button('stop').disabled = !state.running;
    button('takeout').disabled = !connected || !enabled || Boolean(fileImporting);
    button('media').disabled =
      !connected ||
      !enabled ||
      Boolean(fileImporting) ||
      !/(^|\.)(imdb|netflix)\.com$/.test(location.hostname);
    button('retry').disabled = !connected || !enabled || sending;

    if (!shadow.querySelector<HTMLElement>('#debug')!.hidden) {
      const pretty = (raw: string) => {
        try {
          return JSON.stringify(JSON.parse(raw), null, 2);
        } catch {
          return raw;
        }
      };
      set('#request', lastRequestBody ? pretty(lastRequestBody) : 'Nenhum POST nesta sessão.');
      set(
        '#http',
        lastResponseStatus === null ? 'Sem resposta HTTP registrada' : 'HTTP ' + lastResponseStatus,
      );
      set('#response', lastResponseBody ? pretty(lastResponseBody) : 'Sem corpo de resposta.');
      button('copy').disabled = !lastRequestBody;
    }
  }

  fab.onclick = () => {
    panel.hidden = !panel.hidden;
    fab.setAttribute('aria-expanded', String(!panel.hidden));
    render();
  };
  button('connect').onclick = connectDevice;
  button('toggle').onclick = toggleCapture;
  button('start').onclick = startHistoricalImport;
  button('stop').onclick = () => stopHistoricalImport();
  button('takeout').onclick = pickTakeout;
  button('media').onclick = pickMediaCsv;
  button('payload').onclick = () => {
    const debug = shadow.querySelector<HTMLElement>('#debug')!;
    debug.hidden = !debug.hidden;
    render();
  };
  button('copy').onclick = () => {
    if (lastRequestBody) {
      void navigator.clipboard.writeText(lastRequestBody).then(
        () => {
          button('copy').textContent = 'Copiado';
        },
        () => {
          button('copy').textContent = 'Falha ao copiar';
        },
      );
    }
  };
  button('retry').onclick = () => {
    retryAt = 0;
    void flush();
  };
  document.documentElement.appendChild(host);
  render();
  setInterval(() => {
    if (!host.isConnected) document.documentElement.appendChild(host);
    render();
  }, 1500);
}

mountCaptureDock();
setTimeout(observe, 1500);
if (location.hostname === 'myactivity.google.com' && importState().running) {
  scheduleHistoricalImport();
}
void flush();
