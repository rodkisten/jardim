import {
  youtubeVideo,
  extractAllActivityCards,
  parseTakeoutJson,
  parseMediaExportBatch,
  type MediaBatchResult,
} from "@rodkisten/jardim-capture";

declare function GM_getValue<T>(key: string, fallback: T): T;
declare function GM_setValue(key: string, value: unknown): void;
declare function GM_listValues(): string[];
declare function GM_deleteValue(key: string): void;
declare function GM_registerMenuCommand(
  name: string,
  callback: () => void,
): void;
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
  source?: "google_my_activity" | "youtube_history" | "imdb" | "netflix";
  product?: string;
  detail?: string;
  isPotentiallyTruncated?: boolean;
  mediaMetadata?: MediaBatchResult["records"][number]["metadata"];
};

type DebugSnapshot = {
  timestamp: string;
  durationMs: number | null;
  batchCount: number;
  requestBody: string;
  responseStatus: number | null;
  responseBody: string;
  error: string | null;
};

const endpoint = "https://jardim.migos.club/v1/events/batch";
const MAX_SAFE_TITLE_LEN = 500;
const MAX_QUEUE_SIZE = 10_000;
const FLUSH_THRESHOLD = 1900;
const DEFAULT_BATCH_SIZE = 25;
const MIN_BATCH_SIZE = 1;
const MAX_BATCH_SIZE = 500;

let sending = false;
let flushRequested = false;
let retryAt = 0;
let attempts = 0;
let lastPage = "";
let uiRenderCallback: (() => void) | null = null;

const debugState: DebugSnapshot = {
  timestamp: "",
  durationMs: null,
  batchCount: 0,
  requestBody: "",
  responseStatus: null,
  responseBody: "",
  error: null,
};

function notifyUi() {
  uiRenderCallback?.();
}

function getBatchSize(): number {
  const raw = Number(
    GM_getValue<number>("jardim.batchSize", DEFAULT_BATCH_SIZE),
  );
  if (!Number.isFinite(raw)) return DEFAULT_BATCH_SIZE;
  return Math.min(MAX_BATCH_SIZE, Math.max(MIN_BATCH_SIZE, Math.round(raw)));
}

function setBatchSize(value: number): number {
  const normalized = Number.isFinite(value)
    ? Math.min(MAX_BATCH_SIZE, Math.max(MIN_BATCH_SIZE, Math.round(value)))
    : DEFAULT_BATCH_SIZE;
  GM_setValue("jardim.batchSize", normalized);
  notifyUi();
  return normalized;
}

/** Gera título limpo sem cortar palavras no meio quando ultrapassa o limite seguro. */
function buildCleanTitle(text: string, maxLen = MAX_SAFE_TITLE_LEN): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return (
    lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced
  ).trim();
}

function queue(): Capture[] {
  return GM_listValues()
    .filter((key) => key.startsWith("jardim.event."))
    .map((key) => GM_getValue<Capture>(key, null!))
    .filter(Boolean)
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
}

function queueLength(): number {
  return GM_listValues().filter((key) => key.startsWith("jardim.event."))
    .length;
}

function status(message: string) {
  GM_setValue("jardim.status", message);
  notifyUi();
}

function connectDevice() {
  const current = GM_getValue("jardim.token", "");
  const token = prompt(
    current
      ? "Cole um novo token de 64 caracteres hexadecimais para substituir o atual:"
      : "Crie um dispositivo no Jardim e cole o token de captura aqui:",
  );
  if (token === null) return;
  const trimmed = token.trim();
  if (!/^[a-f0-9]{64}$/.test(trimmed)) {
    status("Token inválido: esperado 64 caracteres hexadecimais.");
    return;
  }
  GM_setValue("jardim.token", trimmed);
  GM_setValue("jardim.enabled", true);
  retryAt = 0;
  attempts = 0;
  status("Dispositivo conectado e captura ativada.");
  observe();
  void flush();
}
GM_registerMenuCommand("Jardim · conectar dispositivo", connectDevice);

function toggleCapture(fromMenu = false) {
  const enabled = !GM_getValue("jardim.enabled", false);
  GM_setValue("jardim.enabled", enabled);
  if (!enabled) {
    stopHistoricalImport("Captura pausada. A fila foi preservada.");
  } else {
    retryAt = 0;
    status("Captura ativada.");
    observe();
    void flush();
  }
  if (fromMenu) {
    alert(
      enabled
        ? "Captura ativada no YouTube, Google My Activity, IMDb e Netflix."
        : "Captura pausada. A fila foi preservada.",
    );
  }
}
GM_registerMenuCommand("Jardim · ativar/pausar captura", () =>
  toggleCapture(true),
);

GM_registerMenuCommand("Jardim · fila e reenviar", () => {
  alert(
    `${queueLength()} atividade(s) na fila. ${GM_getValue("jardim.status", "")}`,
  );
  retryAt = 0;
  void flush();
});

let fileImporting: "json" | "csv" | null = null;

function pickTakeout(fromMenu = false) {
  if (
    !GM_getValue("jardim.enabled", false) ||
    !GM_getValue("jardim.token", "")
  ) {
    const msg = "Conecte e ative a captura primeiro.";
    if (fromMenu) alert(msg);
    else status(msg);
    return;
  }
  if (fileImporting) return;
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".json,application/json";
  picker.multiple = true;
  picker.addEventListener(
    "change",
    () => {
      const files = Array.from(picker.files || []);
      void importTakeoutFiles(files, fromMenu);
    },
    { once: true },
  );
  picker.click();
}
GM_registerMenuCommand("Jardim · importar Google Takeout (JSON)", () =>
  pickTakeout(true),
);

async function importTakeoutFiles(files: File[], notifyAlert = false) {
  if (fileImporting || files.length === 0) return;
  fileImporting = "json";
  notifyUi();
  let added = 0;
  let skipped = 0;
  let truncatedCount = 0;

  try {
    const batchSize = getBatchSize();
    for (const file of files) {
      if (file.size > 32 * 1024 * 1024)
        throw new Error(`Arquivo "${file.name}" acima de 32 MiB.`);
      status(`Lendo ${file.name}...`);
      const result = parseTakeoutJson(await file.text());
      skipped += result.skipped + result.duplicates;
      truncatedCount += result.truncated;

      for (const event of result.events) {
        if (!GM_getValue("jardim.enabled", false))
          throw new Error("Importação pausada.");
        const id = await activityId([
          event.observedAt,
          event.product,
          event.detail,
          event.url,
        ]);
        const key = "jardim.event." + id;
        if (GM_getValue<Capture | null>(key, null)) {
          skipped++;
          continue;
        }
        if (queueLength() >= FLUSH_THRESHOLD) {
          await flush();
          if (queueLength() >= FLUSH_THRESHOLD) {
            throw new Error(
              "Fila cheia. Sincronize e selecione novamente os arquivos.",
            );
          }
        }
        GM_setValue(key, { ...event, id });
        added++;
        if (added % batchSize === 0) {
          status(`Takeout: ${added} enfileirados...`);
          await flush();
        }
      }
    }
    await flush();
    const truncNote =
      truncatedCount > 0 ? ` (${truncatedCount} truncados na origem)` : "";
    status(
      `Takeout: ${added} registros enfileirados; ${skipped} ignorados/duplicados${truncNote}.`,
    );
  } catch (error) {
    status(
      `Takeout: ${added} registros preservados. ${error instanceof Error ? error.message : "Falha"}`,
    );
  } finally {
    fileImporting = null;
    notifyUi();
    if (notifyAlert) alert(GM_getValue("jardim.status", ""));
  }
}

function pickMediaCsv(fromMenu = false) {
  if (
    !GM_getValue("jardim.enabled", false) ||
    !GM_getValue("jardim.token", "")
  ) {
    const msg = "Conecte e ative a captura primeiro.";
    if (fromMenu) alert(msg);
    else status(msg);
    return;
  }
  if (fileImporting) return;
  const provider = location.hostname.endsWith("netflix.com")
    ? "netflix"
    : "imdb";
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".csv,text/csv";
  picker.multiple = true;
  picker.addEventListener(
    "change",
    () => {
      void importMediaFiles(Array.from(picker.files || []), provider, fromMenu);
    },
    { once: true },
  );
  picker.click();
}

async function importMediaFiles(
  files: File[],
  provider: "imdb" | "netflix",
  notifyAlert = false,
) {
  if (fileImporting || files.length === 0) return;
  fileImporting = "csv";
  notifyUi();
  let added = 0;
  let skipped = 0;
  let truncatedCount = 0;

  try {
    const batchSize = getBatchSize();
    for (const file of files) {
      if (file.size > 32 * 1024 * 1024)
        throw new Error(`Arquivo "${file.name}" acima de 32 MiB.`);
      status(`Lendo ${file.name}...`);
      const batch = parseMediaExportBatch(await file.text(), provider);
      skipped += batch.skipped + batch.duplicates;
      truncatedCount += batch.truncated;

      for (const record of batch.records) {
        if (!GM_getValue("jardim.enabled", false))
          throw new Error("Importação pausada.");
        const product = provider === "imdb" ? "IMDb" : "Netflix";
        const detail =
          record.title + (record.rating ? ` · ${record.rating}/10` : "");
        const url = record.externalId
          ? `https://www.imdb.com/title/${record.externalId}/`
          : "https://www.netflix.com/viewingactivity";
        const id = await activityId([
          provider,
          record.kind,
          record.observedAt,
          detail,
          url,
        ]);

        if (GM_getValue<Capture | null>("jardim.event." + id, null)) {
          skipped++;
          continue;
        }
        if (queueLength() >= FLUSH_THRESHOLD) {
          await flush();
          if (queueLength() >= FLUSH_THRESHOLD) {
            throw new Error("Fila cheia. Registros anteriores preservados.");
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
        GM_setValue("jardim.event." + id, event);
        added++;
        if (added % batchSize === 0) {
          status(`Mídia (${product}): ${added} enfileirados...`);
          await flush();
        }
      }
    }
    const truncNote =
      truncatedCount > 0 ? ` (${truncatedCount} possivelmente truncados)` : "";
    status(
      `${added} registros de mídia enfileirados; ${skipped} ignorados/duplicados${truncNote}.`,
    );
    await flush();
  } catch (error) {
    status(error instanceof Error ? error.message : "Falha na importação CSV");
  } finally {
    fileImporting = null;
    notifyUi();
    if (notifyAlert) alert(GM_getValue("jardim.status", ""));
  }
}
GM_registerMenuCommand("Jardim · importar CSV IMDb/Netflix", () =>
  pickMediaCsv(true),
);

type ImportState = {
  running: boolean;
  scanned: number;
  queued: number;
  samePosition: number;
  lastHeight: number;
  startedAt: number;
};
const importStateKey = "jardim.myactivity.import";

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
  return `Importação ${state.running ? "em execução" : "pausada"}: ${state.scanned} cards observados, ${state.queued} novos na fila, ${queueLength()} pendentes. ${GM_getValue("jardim.status", "")}`;
}

let importTimer: ReturnType<typeof setTimeout> | null = null;
function stopHistoricalImport(reason = "Importação pausada.") {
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
    location.hostname !== "myactivity.google.com" ||
    !GM_getValue("jardim.enabled", false) ||
    !importState().running
  ) {
    return;
  }
  if (document.visibilityState !== "visible") {
    scheduleHistoricalImport();
    return;
  }
  await scanMyActivity();
  await flush();
  if (!importState().running) return;
  if (queueLength() >= FLUSH_THRESHOLD) {
    stopHistoricalImport(
      "Fila próxima do limite. Sincronize e retome a importação.",
    );
    return;
  }
  const root = document.scrollingElement || document.documentElement;
  const previous = importState();
  const position = root.scrollTop;
  const before = root.scrollHeight;
  root.scrollTo({ top: before, behavior: "instant" });
  const stuck =
    position >= before - root.clientHeight - 8 &&
    previous.lastHeight === before;
  const samePosition = stuck ? previous.samePosition + 1 : 0;
  GM_setValue(importStateKey, {
    ...previous,
    lastHeight: before,
    samePosition,
  });
  notifyUi();
  if (samePosition >= 12) {
    stopHistoricalImport(
      "Fim do conteúdo carregável. Verifique se há mais páginas ou filtros.",
    );
    return;
  }
  scheduleHistoricalImport();
}

function startHistoricalImport(fromMenu = false) {
  if (location.hostname !== "myactivity.google.com") {
    const msg =
      "Abra https://myactivity.google.com/myactivity para importar o histórico.";
    if (fromMenu) alert(msg);
    else status(msg);
    return;
  }
  if (
    !GM_getValue("jardim.enabled", false) ||
    !GM_getValue("jardim.token", "")
  ) {
    const msg = "Conecte um dispositivo e ative a captura antes de importar.";
    if (fromMenu) alert(msg);
    else status(msg);
    return;
  }
  GM_setValue(importStateKey, {
    ...importState(),
    running: true,
    samePosition: 0,
    startedAt: Date.now(),
  });
  status("Rolando e capturando histórico do My Activity...");
  scheduleHistoricalImport();
}
GM_registerMenuCommand("Jardim · importar histórico visível + rolagem", () =>
  startHistoricalImport(true),
);
GM_registerMenuCommand("Jardim · pausar importação", () => {
  stopHistoricalImport();
});
GM_registerMenuCommand("Jardim · progresso da importação", () => {
  alert(importStatus());
});

async function activityId(parts: string[]) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(parts)),
    ),
  );
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

let activityScanning = false;
let activityRescan = false;

async function scanMyActivity() {
  if (
    location.hostname !== "myactivity.google.com" ||
    !GM_getValue("jardim.enabled", false)
  ) {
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
      let queued = queueLength();
      let newlyQueued = 0;

      const batch = extractAllActivityCards(document);

      if (batch.diagnostics.warnings.length > 0 && batch.records.length === 0) {
        status(batch.diagnostics.warnings[0]);
      }

      for (const parsed of batch.records) {
        if (!GM_getValue("jardim.enabled", false)) break;
        if (queued >= MAX_QUEUE_SIZE) {
          status("Fila cheia; sincronize para continuar.");
          break;
        }

        const {
          day,
          time,
          product,
          detail,
          url,
          observedAt,
          isPotentiallyTruncated,
        } = parsed;
        const id = await activityId([day, time, product, detail, url]);
        const seenKey = "jardim.activity.seen." + day;
        const seen = GM_getValue<string[]>(seenKey, []);

        if (
          seen.includes(id) ||
          GM_getValue<Capture | null>("jardim.event." + id, null)
        )
          continue;

        const event: Capture = {
          id,
          title: buildCleanTitle(detail),
          observedAt,
          url,
          source: "google_my_activity",
          product,
          detail,
          isPotentiallyTruncated,
        };
        GM_setValue("jardim.event." + id, event);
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
      if (newlyQueued > 0) notifyUi();
    } while (activityRescan && GM_getValue("jardim.enabled", false));
  } catch (error) {
    status(
      error instanceof Error ? error.message : "Falha ao capturar atividade",
    );
  } finally {
    activityScanning = false;
    void flush();
  }
}

let netflixSession = "";
function observeNetflix() {
  const match = location.pathname.match(/^\/watch\/(\d+)$/);
  if (!match) {
    netflixSession = "";
    return;
  }
  const video = document.querySelector("video");
  if (!video || video.paused || video.ended || video.currentTime < 30) return;
  const watchId = match[1];
  if (netflixSession === watchId || queueLength() >= MAX_QUEUE_SIZE) return;
  const rawTitle =
    document.querySelector('[data-uia="video-title"]')?.textContent ||
    document.title;
  const title = buildCleanTitle(rawTitle);
  if (!title || /^Netflix$/i.test(title)) return;
  const event: Capture = {
    id: crypto.randomUUID(),
    source: "netflix",
    product: "Netflix",
    title,
    detail: rawTitle.replace(/\s+/g, " ").trim(),
    observedAt: new Date().toISOString(),
    url: "https://www.netflix.com/watch/" + watchId,
  };
  GM_setValue("jardim.event." + event.id, event);
  netflixSession = watchId;
  notifyUi();
  void flush();
}

function observe() {
  if (!GM_getValue("jardim.enabled", false)) return;
  if (location.hostname === "myactivity.google.com") {
    void scanMyActivity();
    return;
  }
  if (location.hostname === "www.netflix.com") {
    observeNetflix();
    return;
  }
  const video = youtubeVideo(location.href);
  if (!video) {
    lastPage = "";
    return;
  }
  if (lastPage === video.id) return;
  if (queueLength() >= MAX_QUEUE_SIZE) {
    status("Fila cheia; conecte para sincronizar.");
    return;
  }
  const rawTitle = (
    document.querySelector("h1")?.textContent || document.title
  ).replace(/\s*- YouTube$/, "");
  const title = buildCleanTitle(rawTitle) || "Vídeo do YouTube";
  const event: Capture = {
    id: crypto.randomUUID(),
    source: "youtube_history",
    product: "YouTube",
    title,
    detail: rawTitle.replace(/\s+/g, " ").trim() || title,
    url: video.url,
    observedAt: new Date().toISOString(),
  };
  GM_setValue("jardim.event." + event.id, event);
  lastPage = video.id;
  notifyUi();
  void flush();
}

async function flush(manual = false) {
  if (sending) {
    flushRequested = true;
    return;
  }
  if (!manual && Date.now() < retryAt) return;
  if (!GM_getValue("jardim.enabled", false)) {
    if (manual) status("Ative a captura antes de sincronizar.");
    return;
  }
  const token = GM_getValue("jardim.token", "");
  if (!token) {
    if (manual) status("Conecte um dispositivo antes de sincronizar.");
    return;
  }
  if (!queueLength()) {
    if (manual) status("Fila vazia. Nada para enviar.");
    return;
  }

  sending = true;
  notifyUi();

  try {
    do {
      flushRequested = false;
      while (queueLength() && GM_getValue("jardim.enabled", false)) {
        const batchSize = getBatchSize();
        const batch = queue().slice(0, batchSize);
        const requestBody = JSON.stringify({ events: batch });
        const startedAt = performance.now();

        debugState.timestamp = new Date().toISOString();
        debugState.durationMs = null;
        debugState.batchCount = batch.length;
        debugState.requestBody = requestBody;
        debugState.responseStatus = null;
        debugState.responseBody = "";
        debugState.error = null;
        notifyUi();

        const response = await new Promise<{
          status: number;
          responseText: string;
        }>((resolve, reject) =>
          GM_xmlhttpRequest({
            method: "POST",
            url: endpoint,
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            data: requestBody,
            timeout: 20000,
            onload: resolve,
            onerror: () => reject(Error("Sem conexão")),
            ontimeout: () => reject(Error("Tempo esgotado")),
          }),
        );

        debugState.durationMs = Math.round(performance.now() - startedAt);
        debugState.responseStatus = response.status;
        debugState.responseBody = response.responseText;
        notifyUi();

        if (response.status !== 200) {
          throw Error(
            response.status === 401
              ? "Token inválido ou revogado (401). Reconecte o dispositivo."
              : `Servidor retornou HTTP ${response.status}`,
          );
        }

        let result: { acknowledged?: unknown };
        try {
          result = JSON.parse(response.responseText) as {
            acknowledged?: unknown;
          };
        } catch {
          throw Error("Resposta JSON inválida do servidor.");
        }

        const ids = new Set(batch.map((event) => event.id));
        if (
          !Array.isArray(result.acknowledged) ||
          new Set(result.acknowledged).size !== result.acknowledged.length ||
          result.acknowledged.some(
            (id) => typeof id !== "string" || !ids.has(id),
          )
        ) {
          throw Error('Confirmação inválida no campo "acknowledged".');
        }

        const accepted = new Set(result.acknowledged as string[]);
        for (const id of accepted) GM_deleteValue("jardim.event." + id);
        GM_setValue(
          "jardim.ackCount",
          GM_getValue("jardim.ackCount", 0) + accepted.size,
        );
        if (accepted.size)
          GM_setValue("jardim.lastSync", new Date().toISOString());
        notifyUi();

        if (accepted.size !== batch.length) {
          throw Error(
            `Confirmação parcial: ${accepted.size}/${batch.length}. Pendentes preservados.`,
          );
        }
      }
    } while (
      flushRequested &&
      queueLength() &&
      GM_getValue("jardim.enabled", false)
    );

    attempts = 0;
    retryAt = 0;
    status("Tudo sincronizado.");
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Falha ao enviar.";
    debugState.error = msg;
    attempts++;
    retryAt =
      Date.now() +
      Math.min(300000, 1000 * 2 ** Math.min(attempts, 9)) *
        (0.8 + Math.random() * 0.4);
    status(msg);
  } finally {
    sending = false;
    notifyUi();
  }
}

window.addEventListener("online", () => {
  retryAt = 0;
  void flush();
});
document.addEventListener("yt-navigate-finish", () =>
  setTimeout(observe, 1000),
);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    observe();
    void flush();
  }
});
setInterval(() => {
  observe();
  void flush();
}, 30000);

if (location.hostname === "myactivity.google.com") {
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
  else document.addEventListener("DOMContentLoaded", connect, { once: true });
}

function getSiteContextHint(): string {
  const host = location.hostname;
  if (host === "myactivity.google.com") {
    return 'Você está no Google My Activity: use "Importar histórico" para rolar e capturar automaticamente.';
  }
  if (host.endsWith("netflix.com")) {
    return "Você está na Netflix: vídeos assistidos >30s são capturados automaticamente, ou importe o CSV de histórico.";
  }
  if (host.endsWith("imdb.com")) {
    return 'Você está no IMDb: use "Importar CSV" para enviar suas avaliações ou watchlist exportadas.';
  }
  if (host.includes("youtube.com")) {
    return "Você está no YouTube: vídeos abertos são capturados automaticamente na fila.";
  }
  return "Abra YouTube, Netflix, Google My Activity ou importe um arquivo Takeout JSON / CSV.";
}

function mountCaptureDock() {
  const host = document.createElement("div");
  host.id = "jardim-capture-dock";
  host.style.cssText =
    "all:initial!important;position:fixed!important;left:12px!important;bottom:calc(24px + env(safe-area-inset-bottom))!important;z-index:2147483647!important;display:block!important;";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `<style>
  *{box-sizing:border-box}
  button,input{font:inherit;color:inherit}
  button{background:#262623;border:1px solid #41413d;border-radius:8px;padding:8px 10px;cursor:pointer;transition:background .15s,border-color .15s}
  button:hover:not(:disabled){background:#32322e;border-color:#5a5a54}
  button:disabled{opacity:.42;cursor:not-allowed}
  button.primary{background:#f4ce54;color:#171711;border-color:#f4ce54;font-weight:600}
  button.primary:hover:not(:disabled){background:#f7d874}
  .fab{background:#f4ce54;color:#171711;font:600 13px system-ui;border:0;border-radius:24px;padding:11px 16px;box-shadow:0 4px 16px #0007}
  section{width:min(360px,calc(100vw - 24px));max-height:74dvh;overflow:auto;background:#191918;color:#f4f4ef;border:1px solid #42423d;border-radius:14px;padding:14px;margin-bottom:8px;box-shadow:0 8px 32px #000b;font:12.5px/1.45 system-ui}
  [hidden]{display:none!important}
  small{color:#a8a8a0;font-size:11.5px}
  p{margin:6px 0;overflow-wrap:anywhere}
  .header{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
  .status{color:#f4ce54;font-weight:600;margin:2px 0 6px}
  .steps{list-style:none;padding:8px 10px;margin:8px 0;background:#21211f;border:1px solid #353531;border-radius:10px;display:flex;flex-direction:column;gap:5px}
  .steps li{display:flex;align-items:flex-start;gap:7px;font-size:12px;color:#b8b8b0}
  .steps li.done{color:#8fd18b}
  .steps li.active{color:#f4ce54;font-weight:600}
  .step-badge{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:50%;font-size:10.5px;background:#33332f;flex-shrink:0;margin-top:1px}
  .steps li.done .step-badge{background:#254924;color:#9be897}
  .steps li.active .step-badge{background:#f4ce54;color:#171711}
  .config-row{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#21211f;border:1px solid #353531;border-radius:8px;padding:7px 10px;margin:8px 0}
  .config-row label{font-size:12px;color:#d6d6ce}
  .config-controls{display:flex;align-items:center;gap:4px}
  .config-controls input{width:64px;background:#141413;border:1px solid #454540;border-radius:6px;padding:4px 6px;text-align:right;font-variant-numeric:tabular-nums}
  .presets{display:flex;gap:4px}
  .presets button{padding:3px 6px;font-size:11px;border-radius:5px}
  .actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}
  .hint{background:#20201d;border-left:2px solid #f4ce54;padding:6px 8px;border-radius:0 6px 6px 0;font-size:11.5px;color:#cfcfc7;margin:8px 0}
  #debug{margin-top:10px;padding-top:10px;border-top:1px solid #353531}
  .debug-bar{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:6px 0 4px}
  .badge{padding:2px 6px;border-radius:4px;font:600 11px monospace;background:#2e2e2a}
  .badge.ok{background:#1f4420;color:#9be897}
  .badge.err{background:#4c1d1d;color:#f7a1a1}
  pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:170px;overflow:auto;background:#111110;border:1px solid #2e2e2a;border-radius:6px;padding:8px;margin:4px 0 8px;font:11px/1.4 monospace;color:#e4e4dc}
  </style>
  <section hidden>
    <div class="header">
      <div><strong>Jardim · Captura</strong> <small>v0.6.0</small></div>
      <small id="host-badge"></small>
    </div>
    <p class="status" role="status"></p>

    <ol class="steps" id="steps-list">
      <li id="step-1"><span class="step-badge">1</span><span>Conectar dispositivo com token do Jardim</span></li>
      <li id="step-2"><span class="step-badge">2</span><span>Ativar captura na sessão atual</span></li>
      <li id="step-3"><span class="step-badge">3</span><span id="step-3-label">Capturar atividades ou importar arquivo</span></li>
      <li id="step-4"><span class="step-badge">4</span><span id="step-4-label">Enviar lotes para o servidor</span></li>
    </ol>

    <div class="hint" id="context-hint"></div>

    <p id="metrics"></p>
    <p id="sync"></p>
    <p id="message"></p>

    <div class="config-row">
      <label for="batch-size">Envio por bloco</label>
      <div class="config-controls">
        <div class="presets">
          <button type="button" data-batch="10">10</button>
          <button type="button" data-batch="25">25</button>
          <button type="button" data-batch="100">100</button>
        </div>
        <input id="batch-size" type="number" min="1" max="500" step="1" />
      </div>
    </div>

    <div class="actions">
      <button id="connect">Conectar</button>
      <button id="toggle">Ativar captura</button>
      <button id="start">Importar histórico</button>
      <button id="stop">Pausar importação</button>
      <button id="takeout">Importar JSON</button>
      <button id="media">Importar CSV</button>
      <button id="retry">Sincronizar agora</button>
      <button id="payload">Debug (Req/Res)</button>
    </div>

    <div id="debug" hidden>
      <div class="debug-bar">
        <strong>Último POST /v1/events/batch</strong>
        <span id="http" class="badge">Aguardando</span>
      </div>
      <small id="debug-meta">Dados privados. Nenhum token é exibido.</small>

      <div class="debug-bar">
        <small><strong>Request payload</strong></small>
        <button id="copy-req" type="button" style="padding:3px 7px;font-size:11px">Copiar Request</button>
      </div>
      <pre id="request"></pre>

      <div class="debug-bar">
        <small><strong>Response body</strong></small>
        <button id="copy-res" type="button" style="padding:3px 7px;font-size:11px">Copiar Response</button>
      </div>
      <pre id="response"></pre>
    </div>
  </section>
  <button class="fab" aria-expanded="false">Jardim</button>`;

  const panel = shadow.querySelector("section")!;
  const fab = shadow.querySelector<HTMLButtonElement>(".fab")!;
  const batchInput = shadow.querySelector<HTMLInputElement>("#batch-size")!;
  const button = (id: string) =>
    shadow.querySelector<HTMLButtonElement>("#" + id)!;
  const set = (id: string, value: string) => {
    const node = shadow.querySelector(id)!;
    if (node.textContent !== value) node.textContent = value;
  };

  const prettyJson = (raw: string) => {
    if (!raw) return "";
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  };

  function updateStep(
    stepId: string,
    state: "done" | "active" | "pending",
    badgeText: string,
  ) {
    const li = shadow.querySelector<HTMLLIElement>("#" + stepId)!;
    li.className = state;
    const badge = li.querySelector(".step-badge")!;
    if (badge.textContent !== badgeText) badge.textContent = badgeText;
  }

  function render() {
    const connected = Boolean(GM_getValue("jardim.token", ""));
    const enabled = GM_getValue("jardim.enabled", false);
    const state = importState();
    const pending = queueLength();
    const ackCount = GM_getValue("jardim.ackCount", 0);
    const currentBatchSize = getBatchSize();

    if (
      shadow.activeElement !== batchInput &&
      Number(batchInput.value) !== currentBatchSize
    ) {
      batchInput.value = String(currentBatchSize);
    }

    set("#host-badge", location.hostname.replace(/^www\./, ""));
    set("#context-hint", getSiteContextHint());

    // Atualização dos Steps
    const step1Done = connected;
    const step2Done = connected && enabled;
    const step3Done =
      step2Done && (pending > 0 || ackCount > 0 || state.queued > 0);
    const step4Done = step3Done && pending === 0 && ackCount > 0 && !sending;

    updateStep("step-1", step1Done ? "done" : "active", step1Done ? "✓" : "1");
    updateStep(
      "step-2",
      step2Done ? "done" : step1Done ? "active" : "pending",
      step2Done ? "✓" : "2",
    );
    updateStep(
      "step-3",
      step3Done ? "done" : step2Done ? "active" : "pending",
      step3Done ? "✓" : "3",
    );
    updateStep(
      "step-4",
      step4Done ? "done" : pending > 0 || sending ? "active" : "pending",
      step4Done ? "✓" : "4",
    );

    if (location.hostname === "myactivity.google.com") {
      set(
        "#step-3-label",
        state.running
          ? `Importando cards (${state.queued} novos)...`
          : 'Clicar em "Importar histórico" ou rolar a página',
      );
    } else if (/(^|\.)(imdb|netflix)\.com$/.test(location.hostname)) {
      set(
        "#step-3-label",
        'Assistir (>30s na Netflix) ou clicar em "Importar CSV"',
      );
    } else {
      set("#step-3-label", 'Navegar no YouTube ou clicar em "Importar JSON"');
    }

    set(
      "#step-4-label",
      pending > 0
        ? `Sincronizar ${pending} item(ns) em blocos de ${currentBatchSize}`
        : `Enviar lotes de até ${currentBatchSize} itens para o Jardim`,
    );

    set(
      ".status",
      !connected
        ? "Passo 1: Conecte seu dispositivo"
        : !enabled
          ? "Passo 2: Captura pausada"
          : sending
            ? `Enviando bloco de até ${currentBatchSize} itens...`
            : state.running
              ? "Importando histórico do My Activity..."
              : fileImporting === "json"
                ? "Processando arquivo Takeout JSON..."
                : fileImporting === "csv"
                  ? "Processando arquivo CSV..."
                  : pending > 0
                    ? `${pending} item(ns) aguardando envio`
                    : "Captura ativa e sincronizada",
    );

    set(".fab", "Jardim" + (pending ? " · " + pending : ""));
    set(
      "#metrics",
      `${pending} na fila · ${ackCount} confirmados · ${state.scanned} cards lidos · ${state.queued} novos na importação`,
    );
    const last = GM_getValue("jardim.lastSync", "");
    set(
      "#sync",
      last
        ? "Última confirmação: " + new Date(last).toLocaleString()
        : "Nenhum envio confirmado ainda.",
    );
    set("#message", GM_getValue("jardim.status", ""));

    // Botões e destaque primário contextual
    button("connect").textContent = connected ? "Reconectar" : "Conectar";
    button("connect").className = !connected ? "primary" : "";

    button("toggle").textContent = enabled
      ? "Pausar captura"
      : "Ativar captura";
    button("toggle").className = connected && !enabled ? "primary" : "";

    const canImportHistory =
      connected &&
      enabled &&
      !state.running &&
      location.hostname === "myactivity.google.com";
    button("start").disabled = !canImportHistory;
    button("start").className =
      canImportHistory && pending === 0 ? "primary" : "";

    button("stop").disabled = !state.running;
    button("takeout").disabled =
      !connected || !enabled || Boolean(fileImporting);
    button("media").disabled =
      !connected ||
      !enabled ||
      Boolean(fileImporting) ||
      !/(^|\.)(imdb|netflix)\.com$/.test(location.hostname);

    button("retry").disabled = !connected || !enabled || sending;
    button("retry").className =
      connected && enabled && pending > 0 && !sending ? "primary" : "";

    // Painel Debug
    const debugEl = shadow.querySelector<HTMLElement>("#debug")!;
    if (!debugEl.hidden) {
      const httpBadge = shadow.querySelector<HTMLElement>("#http")!;
      if (debugState.responseStatus !== null) {
        const isOk =
          debugState.responseStatus >= 200 && debugState.responseStatus < 300;
        httpBadge.textContent = `HTTP ${debugState.responseStatus}${debugState.durationMs !== null ? ` · ${debugState.durationMs}ms` : ""}`;
        httpBadge.className = `badge ${isOk ? "ok" : "err"}`;
      } else if (sending) {
        httpBadge.textContent = "Enviando...";
        httpBadge.className = "badge";
      } else if (debugState.error) {
        httpBadge.textContent = "Erro de rede";
        httpBadge.className = "badge err";
      } else {
        httpBadge.textContent = "Sem envio";
        httpBadge.className = "badge";
      }

      set(
        "#debug-meta",
        debugState.timestamp
          ? `${new Date(debugState.timestamp).toLocaleTimeString()} · ${debugState.batchCount} evento(s) no lote${debugState.error ? " · " + debugState.error : ""}`
          : "Dados privados. Nenhum token é exibido.",
      );

      set(
        "#request",
        debugState.requestBody
          ? prettyJson(debugState.requestBody)
          : "Nenhum POST executado nesta sessão.",
      );

      const responseDisplay = debugState.responseBody
        ? prettyJson(debugState.responseBody)
        : debugState.error
          ? `Erro: ${debugState.error}`
          : sending
            ? "Aguardando resposta do servidor..."
            : "Nenhum corpo de resposta recebido.";
      set("#response", responseDisplay);

      button("copy-req").disabled = !debugState.requestBody;
      button("copy-res").disabled = !debugState.responseBody;
    }
  }

  uiRenderCallback = render;

  batchInput.addEventListener("change", () => {
    const updated = setBatchSize(Number(batchInput.value));
    batchInput.value = String(updated);
    status(`Tamanho do bloco configurado para ${updated} evento(s).`);
  });

  shadow
    .querySelectorAll<HTMLButtonElement>("[data-batch]")
    .forEach((presetBtn) => {
      presetBtn.onclick = () => {
        const val = Number(presetBtn.dataset.batch || DEFAULT_BATCH_SIZE);
        const updated = setBatchSize(val);
        batchInput.value = String(updated);
        status(`Tamanho do bloco configurado para ${updated} evento(s).`);
      };
    });

  fab.onclick = () => {
    panel.hidden = !panel.hidden;
    fab.setAttribute("aria-expanded", String(!panel.hidden));
    render();
  };
  button("connect").onclick = connectDevice;
  button("toggle").onclick = () => toggleCapture(false);
  button("start").onclick = () => startHistoricalImport(false);
  button("stop").onclick = () => stopHistoricalImport();
  button("takeout").onclick = () => pickTakeout(false);
  button("media").onclick = () => pickMediaCsv(false);

  button("payload").onclick = () => {
    const debug = shadow.querySelector<HTMLElement>("#debug")!;
    debug.hidden = !debug.hidden;
    button("payload").textContent = debug.hidden
      ? "Debug (Req/Res)"
      : "Ocultar Debug";
    render();
  };

  const copyWithFeedback = (
    btnId: string,
    text: string,
    defaultLabel: string,
  ) => {
    if (!text) return;
    void navigator.clipboard.writeText(text).then(
      () => {
        button(btnId).textContent = "Copiado!";
        setTimeout(() => {
          button(btnId).textContent = defaultLabel;
        }, 1500);
      },
      () => {
        button(btnId).textContent = "Erro ao copiar";
      },
    );
  };

  button("copy-req").onclick = () =>
    copyWithFeedback("copy-req", debugState.requestBody, "Copiar Request");
  button("copy-res").onclick = () =>
    copyWithFeedback("copy-res", debugState.responseBody, "Copiar Response");

  button("retry").onclick = () => {
    retryAt = 0;
    observe();
    void flush(true);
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
if (location.hostname === "myactivity.google.com" && importState().running) {
  scheduleHistoricalImport();
}
void flush();
