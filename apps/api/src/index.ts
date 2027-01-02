import { githubPreview } from "./github-preview";
import { publishEntry, readPublication } from "./publications";
import { requestDiagnostics, type FailureReporter } from "./observability";
import { enrichedPreview, processMediaEnrichment } from "./media-enrichment";
import { readPreviewAsset } from "./preview-assets";
import { enrichCapturedPages } from "./page-metadata-jobs";
import { tmdbByImdb } from "./tmdb";
import { cloudSyncStatus, cloudSyncPull, cloudSyncPush } from "./cloud-sync";
import { lifeIngestRead, lifeIngestPush, lifeIngestDelete } from "./life-ingest";
import {
  publishAutomatedDiary,
  downloadAutomatedDiary,
} from "./automated-diary";
import { sophiaPlan } from "./sophia";
import { semanticSearch } from "./intelligence";
import { oracleUsage } from "./oracle-usage";
import { oracle } from "./oracle";
import { discovery } from "./discovery";
import { ingestInbox, listInbox, decideInbox } from "./inbox";
import { linkThumbnail } from "./link-preview";
import { tweetPreview } from "./tweet-preview";
import { lectio } from "./lectio";
import { faith } from "./faith";
import { alexandriaRoute } from "./alexandria/route";
import { scriptorium } from "./scriptorium";
import { publishFaith, readFaith } from "./faith-publications";
import { saintCalendar } from "./saints-calendar";
import { saintImage } from "./saints-image";
import { preferences } from "./preferences";
import {
  integrationStatus,
  spotifyStart,
  spotifyCallback,
  syncSpotify,
  spotifyVideoDiscovery,
  spotifyCulturalMetadata,
  spotifyEditorialMetadata,
  spotifyAlbumMetadata,
  spotifyPlaylistItems,
  spotifyArtistMetadata,
  spotifyTrackMetadata,
  spotifyRecentHistory,
  lastfmRecentHistory,
  disconnectSpotify,
  searchTmdb,
} from "./integrations";
import { weather } from "./weather";
import { cachedAcousticEnrichment } from "./acoustic-enrichment";
import {
  sealCapsule,
  listCapsules,
  readCapsule,
  capsuleCard,
} from "./capsules";
import { media } from "./media";
import { studioCatalog } from "./studio-catalog";
import { readImageOcr, searchImageOcr } from "./image-ocr";
import { searchUnified } from "./unified-search";
import { enqueueImageOcr, imageOcrStatus } from "./image-ocr-queue";
import { enqueueAudioTranscript } from "./audio-transcript-queue";
import { audioTranscriptionEnabled, readAudioTranscript } from "./audio-transcript-read";
import { mutate, revisionPage, history } from "./revisions";
import { ingest, devices } from "./capture";
import { ingestCulturalPlays, listCulturalPlays } from "./cultural-import";
import { activityList, activityOverview } from "./activity";
import { Push } from "@rodkisten/jardim-contracts";
import { findReceipts, findSession } from "@rodkisten/jardim-database";
import {
  cookie,
  equalSecret,
  hash,
  sessionToken,
  SESSION_AGE_SECONDS,
} from "./auth";
import { loginPage } from "./login";
import { assets } from "./assets.generated";

const BATCH_INGEST_MAX_BYTES = 2 * 1024 * 1024; // 2 MiB (suporta blocos maiores configurados na UI)
const ALLOWED_CAPTURE_SOURCES = [
  "youtube_history",
  "google_my_activity",
  "imdb",
  "netflix",
];

const json = (data: unknown, status = 200) => Response.json(data, { status });

const jsonError = (
  status: number,
  code: string,
  error: string,
  context: Record<string, unknown> = {},
) =>
  Response.json(
    {
      ok: false,
      code,
      error,
      ...context,
    },
    { status },
  );

function diagnoseBatchPayload(rawText: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      validJson: false,
      parseError: err instanceof Error ? err.message : "JSON malformado",
      payloadBytes: rawText.length,
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      validJson: true,
      payloadType: Array.isArray(parsed) ? "array" : typeof parsed,
      expectedType: 'object com chave "events": Array<CaptureEvent>',
    };
  }

  const events = (parsed as { events?: unknown }).events;
  if (!Array.isArray(events)) {
    return {
      validJson: true,
      hasEventsKey: "events" in (parsed as Record<string, unknown>),
      eventsType: typeof events,
      expectedType: "Array<CaptureEvent>",
    };
  }

  const fieldAnomalies: Array<{
    index: number;
    id: unknown;
    issues: string[];
    keys: string[];
  }> = [];

  events.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      fieldAnomalies.push({
        index,
        id: null,
        issues: [`Item não é um objeto (recebido: ${typeof item})`],
        keys: [],
      });
      return;
    }
    const ev = item as Record<string, unknown>;
    const issues: string[] = [];

    if (typeof ev.id !== "string" || !/^[0-9a-f-]{36}$/i.test(ev.id)) {
      issues.push(`id inválido (${String(ev.id)})`);
    }
    if (typeof ev.title !== "string" || !ev.title.trim()) {
      issues.push("title ausente ou vazio");
    } else if (ev.title.length > 500) {
      issues.push(`title excede 500 chars (${ev.title.length})`);
    }
    if (typeof ev.url !== "string" || !ev.url.trim()) {
      issues.push("url ausente ou vazia");
    } else {
      try {
        new URL(ev.url);
      } catch {
        issues.push(`url malformada (${ev.url.slice(0, 80)})`);
      }
    }
    if (
      typeof ev.observedAt !== "string" ||
      Number.isNaN(Date.parse(ev.observedAt))
    ) {
      issues.push(`observedAt ISO inválido (${String(ev.observedAt)})`);
    }
    if (
      ev.source !== undefined &&
      (typeof ev.source !== "string" ||
        !ALLOWED_CAPTURE_SOURCES.includes(ev.source))
    ) {
      issues.push(
        `source inválido ("${String(ev.source)}"; permitidos: ${ALLOWED_CAPTURE_SOURCES.join(", ")})`,
      );
    }

    if (issues.length > 0 && fieldAnomalies.length < 10) {
      fieldAnomalies.push({
        index,
        id: ev.id ?? null,
        issues,
        keys: Object.keys(ev),
      });
    }
  });

  return {
    validJson: true,
    payloadBytes: rawText.length,
    eventCount: events.length,
    fieldAnomaliesCount: fieldAnomalies.length,
    fieldAnomalies,
    firstEventKeys:
      events[0] && typeof events[0] === "object"
        ? Object.keys(events[0] as object)
        : [],
  };
}

async function handleBatchIngestWithRichErrors(
  request: Request,
  env: Env,
  rawText: string,
): Promise<Response> {
  let response: Response;
  try {
    response = await ingest(request, env, rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const stack =
      err instanceof Error
        ? err.stack?.split("\n").slice(0, 4).join(" | ")
        : undefined;
    return jsonError(
      500,
      "INGEST_UNHANDLED_EXCEPTION",
      `Falha interna ao processar lote: ${message}`,
      {
        endpoint: "/v1/events/batch",
        stack,
        diagnostics: diagnoseBatchPayload(rawText),
      },
    );
  }

  if (response.status >= 400) {
    const originalBodyText = await response.text();
    let originalJson: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(originalBodyText);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        originalJson = parsed as Record<string, unknown>;
      }
    } catch {
      // Mantém texto bruto no contexto se não for JSON
    }

    const baseMessage =
      typeof originalJson.error === "string"
        ? originalJson.error
        : originalBodyText.trim() ||
          `Falha na ingestão (HTTP ${response.status})`;

    return jsonError(
      response.status,
      typeof originalJson.code === "string"
        ? originalJson.code
        : `INGEST_HTTP_${response.status}`,
      baseMessage,
      {
        ...originalJson,
        endpoint: "/v1/events/batch",
        httpStatus: response.status,
        rawServerError:
          originalBodyText && !Object.keys(originalJson).length
            ? originalBodyText
            : undefined,
        allowedSources: ALLOWED_CAPTURE_SOURCES,
        diagnostics: diagnoseBatchPayload(rawText),
      },
    );
  }

  return response;
}

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url),
    path = url.pathname;
  if (path === "/health") return json({ ok: true, service: "jardim" });
  if (!env.JARDIM_PASSWORD) {
    return jsonError(
      503,
      "SERVICE_NOT_CONFIGURED",
      "Serviço não configurado (JARDIM_PASSWORD ausente).",
    );
  }
  if (path === "/v2/spotify/callback" && request.method === "GET")
    return spotifyCallback(env, url);

  // GM_xmlhttpRequest uses an explicit scoped token and does not rely on the web session cookie.
  if (path === "/v1/events/batch" && request.method === "POST") {
    const contentLength = Number(request.headers.get("content-length") || 0);
    const text = await limitedBody(request, BATCH_INGEST_MAX_BYTES);
    if (text === null) {
      return jsonError(
        413,
        "BATCH_PAYLOAD_TOO_LARGE",
        "Lote excede o limite máximo de tamanho.",
        {
          endpoint: "/v1/events/batch",
          contentLengthHeader: contentLength || null,
          maxBytes: BATCH_INGEST_MAX_BYTES,
          hint: 'Reduza o "Envio por bloco" no painel do userscript (ex.: 25 ou 100 eventos).',
        },
      );
    }
    return handleBatchIngestWithRichErrors(request, env, text);
  }

  if (path === "/v2/inbox/events" && request.method === "POST") {
    const text = await limitedBody(request, 8192);
    return text === null
      ? jsonError(
          413,
          "INBOX_PAYLOAD_TOO_LARGE",
          "Payload do inbox excede 8192 bytes.",
          {
            maxBytes: 8192,
          },
        )
      : ingestInbox(request, env, text);
  }

  const faithPublication = path.match(
    /^\/v2\/faith\/publications\/(fides-et-ratio|sacra-scriptura|bibliotheca)\/([a-z0-9][a-z0-9-]{0,79})$/,
  );
  if (faithPublication) {
    const serviceKey = (env as Env & { JARDIM_AUTOMATION_TOKEN?: string })
      .JARDIM_AUTOMATION_TOKEN;
    if (!serviceKey)
      return jsonError(
        503,
        "AUTOMATION_NOT_CONFIGURED",
        "Publicação automática não configurada",
      );
    const supplied = request.headers
      .get("authorization")
      ?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!supplied || !(await equalSecret(supplied, serviceKey)))
      return jsonError(401, "UNAUTHORIZED", "Autenticação necessária");
    if (request.method !== "GET")
      return jsonError(405, "METHOD_NOT_ALLOWED", "Método inválido", {
        allowed: ["GET"],
      });
    return readFaith(env, faithPublication[1], faithPublication[2]);
  }

  if (
    ["/v2/faith/publications", "/faith/publications"].includes(path) &&
    request.method === "POST"
  ) {
    const serviceKey = (env as Env & { JARDIM_AUTOMATION_TOKEN?: string })
      .JARDIM_AUTOMATION_TOKEN;
    if (!serviceKey)
      return jsonError(
        503,
        "AUTOMATION_NOT_CONFIGURED",
        "Publicação automática não configurada",
      );
    const supplied = request.headers
      .get("authorization")
      ?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!supplied || !(await equalSecret(supplied, serviceKey)))
      return jsonError(401, "UNAUTHORIZED", "Autenticação necessária");
    const body = await limitedBody(request, 131072);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Publicação muito grande", {
          maxBytes: 131072,
        })
      : publishFaith(env, body);
  }

  // Service-authenticated publication is independent from browser sessions and CORS origins.
  const automation = path.match(
    /^\/v2\/diary\/automated\/(\d{4}-\d{2}-\d{2})\/(morning|evening)$/,
  );
  if (automation) {
    if (request.method !== "PUT")
      return jsonError(405, "METHOD_NOT_ALLOWED", "Método inválido", {
        allowed: ["PUT"],
      });
    const serviceKey = (env as Env & { JARDIM_AUTOMATION_TOKEN?: string })
      .JARDIM_AUTOMATION_TOKEN;
    if (!serviceKey)
      return jsonError(
        503,
        "AUTOMATION_NOT_CONFIGURED",
        "Publicação automática não configurada",
      );
    const supplied = request.headers
      .get("authorization")
      ?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!supplied || !(await equalSecret(supplied, serviceKey)))
      return jsonError(401, "UNAUTHORIZED", "Autenticação necessária");
    const body = await limitedBody(request, 131072);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Publicação muito grande", {
          maxBytes: 131072,
        })
      : publishAutomatedDiary(
          env,
          automation[1],
          automation[2] as "morning" | "evening",
          body,
        );
  }

  const publication = path.match(
    /^\/v2\/publications\/([a-z0-9][a-z0-9-]{0,79})$/,
  );
  if (publication) {
    const serviceKey = (env as Env & { JARDIM_AUTOMATION_TOKEN?: string })
      .JARDIM_AUTOMATION_TOKEN;
    if (!serviceKey)
      return jsonError(
        503,
        "AUTOMATION_NOT_CONFIGURED",
        "Publicação automática não configurada",
      );
    const supplied = request.headers
      .get("authorization")
      ?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!supplied || !(await equalSecret(supplied, serviceKey)))
      return jsonError(401, "UNAUTHORIZED", "Autenticação necessária");
    if (request.method === "GET") return readPublication(env, publication[1]);
    if (request.method !== "PUT")
      return jsonError(405, "METHOD_NOT_ALLOWED", "Método inválido", {
        allowed: ["GET", "PUT"],
      });
    const body = await limitedBody(request, 524288);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Publicação muito grande", {
          maxBytes: 524288,
        })
      : publishEntry(env, publication[1], body);
  }

  // Same-origin writes protect the password session against cross-site form submissions.
  if (
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("origin") !== url.origin
  ) {
    return jsonError(
      403,
      "INVALID_ORIGIN",
      "Origem inválida para escrita baseada em sessão.",
      {
        receivedOrigin: request.headers.get("origin"),
        expectedOrigin: url.origin,
        path,
        method: request.method,
      },
    );
  }

  if (path === "/auth/login" && request.method === "POST") {
    if (Number(request.headers.get("content-length") || 0) > 2048)
      return jsonError(413, "PAYLOAD_TOO_LARGE", "Pedido muito grande", {
        maxBytes: 2048,
      });
    const ip = await hash(request.headers.get("CF-Connecting-IP") || "local");
    const now = Date.now();
    await env.DB.prepare(
      "INSERT INTO login_attempts(ip_hash, attempts, window_start) VALUES(?,1,?) ON CONFLICT(ip_hash) DO UPDATE SET attempts=CASE WHEN window_start < ? THEN 1 ELSE attempts+1 END, window_start=CASE WHEN window_start < ? THEN excluded.window_start ELSE window_start END",
    )
      .bind(ip, now, now - 900000, now - 900000)
      .run();
    const attempt = await env.DB.prepare(
      "SELECT attempts FROM login_attempts WHERE ip_hash=?",
    )
      .bind(ip)
      .first<{ attempts: number }>();
    if ((attempt?.attempts || 0) > 10)
      return new Response("Muitas tentativas. Aguarde 15 minutos.", {
        status: 429,
        headers: { "Retry-After": "900" },
      });
    const text = await limitedBody(request, 2048);
    if (text === null)
      return jsonError(413, "PAYLOAD_TOO_LARGE", "Pedido muito grande", {
        maxBytes: 2048,
      });
    const password = new URLSearchParams(text).get("password") || "";
    if (!(await equalSecret(password, env.JARDIM_PASSWORD)))
      return new Response(loginPage(true), {
        status: 401,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO sessions(token_hash,expires_at) VALUES(?,?)",
      ).bind(await hash(token), now + SESSION_AGE_SECONDS * 1000),
      env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    ]);
    return new Response(null, {
      status: 303,
      headers: { Location: "/", "Set-Cookie": cookie(token) },
    });
  }

  // The installer contains no account data or credentials and must remain available for userscript updates.
  if (
    [
      "/downloads/jardim-youtube.user.js",
      "/sw.js",
      "/manifest.webmanifest",
      "/icon.svg",
      "/icon-180.png",
      "/icon-192.png",
      "/icon-512.png",
      "/theme.js",
      "/theme.css",
    ].includes(path) &&
    request.method === "GET"
  ) {
    const asset = assets[path];
    return asset
      ? new Response(
          asset.type === "image/png" || asset.type === "application/wasm"
            ? Uint8Array.from(atob(asset.body), (c) => c.charCodeAt(0))
            : asset.body,
          { headers: { "Content-Type": asset.type } },
        )
      : new Response("Não encontrado", { status: 404 });
  }

  const token = sessionToken(request);
  const session = token
    ? await findSession(env.DB, await hash(token), Date.now())
    : null;
  if (path === "/v2/auth/session" && request.method === "GET") {
    return Response.json(
      { authenticated: Boolean(session) },
      { status: session ? 200 : 401, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
    );
  }
  if (!session)
    return path.startsWith("/v1/") ||
      path.startsWith("/v2/") ||
      path.startsWith("/faith/") ||
      path.startsWith("/ocr/") ||
      path.startsWith("/assets/ort-wasm-")
      ? jsonError(401, "SESSION_REQUIRED", "Autenticação necessária", { path })
      : new Response(loginPage(), {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });

  // Fixed, read-only engine/model files; images and OCR text never pass through this binding.
  if (
    /^\/ocr\/v7\/(?:worker\.min\.js|tesseract-core-lstm\.wasm\.js|(?:eng|por)\.traineddata\.gz|LICENSE-(?:tesseract|core|worker)\.txt)$/.test(
      path,
    ) &&
    ["GET", "HEAD"].includes(request.method)
  )
    return (
      (env as Env & { OCR_ASSETS?: Fetcher }).OCR_ASSETS?.fetch(request) ??
      new Response("OCR indisponível", { status: 503 })
    );

  // ONNX runtime binary/factory: authenticated immutable static assets, never embedded.
  if (
    /^\/assets\/ort-wasm-[\w.-]+\.(?:wasm|mjs)$/.test(path) &&
    ["GET", "HEAD"].includes(request.method)
  )
    return (
      (env as Env & { OCR_ASSETS?: Fetcher }).OCR_ASSETS?.fetch(request) ??
      new Response("Runtime local indisponível", { status: 503 })
    );

  const automatedTxt = path.match(
    /^\/v2\/diary\/automated\/(\d{4}-\d{2}-\d{2})\/(morning|evening)\.txt$/,
  );
  if (automatedTxt && request.method === "GET")
    return downloadAutomatedDiary(
      env,
      automatedTxt[1],
      automatedTxt[2] as "morning" | "evening",
    );
  if (path === "/v2/cultural-import" && request.method === "GET")
    return listCulturalPlays(env, url);
  if (path === "/v2/cultural-import" && request.method === "POST") {
    const body = await limitedBody(request, 524288);
    return body === null
      ? jsonError(
          413,
          "PAYLOAD_TOO_LARGE",
          "Importação cultural muito grande",
          { maxBytes: 524288 },
        )
      : ingestCulturalPlays(env, body);
  }
  if (path === "/v2/activity" && request.method === "GET")
    return activityList(env, url);
  if (path === "/v2/activity/overview" && request.method === "GET")
    return activityOverview(env);
  if (path === "/v2/inbox" && request.method === "GET") return listInbox(env);
  const inboxDecision = path.match(/^\/v2\/inbox\/([a-f0-9-]{36})$/);
  if (inboxDecision && request.method === "POST") {
    const text = await limitedBody(request, 1024);
    return text === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Decisão muito grande", {
          maxBytes: 1024,
        })
      : decideInbox(env, inboxDecision[1], text);
  }
  const previewAsset = path.match(/^\/v2\/preview-assets\/([a-f0-9]{64})$/);
  if (previewAsset && ["GET", "HEAD"].includes(request.method))
    return readPreviewAsset(request, env, previewAsset[1]);
  if (path === "/v2/github-preview" && request.method === "GET")
    return githubPreview(env, url);
  if (path === "/v2/tweet-preview" && request.method === "GET")
    return tweetPreview(env, url, request);
  if (path === "/v2/link-preview" && request.method === "GET")
    return enrichedPreview(env, url);
  if (path === "/v2/link-thumbnail" && request.method === "GET")
    return linkThumbnail(url);
  if (path === "/v2/preview-diagnostics" && request.method === "POST") {
    const body = await limitedBody(request, 1024);
    if (body === null)
      return jsonError(413, "PAYLOAD_TOO_LARGE", "Diagnóstico muito grande", {
        maxBytes: 1024,
      });
    try {
      const event = JSON.parse(body);
      if (
        !event ||
        !["blob", "http"].includes(event.source) ||
        !["loaded", "image_error"].includes(event.result) ||
        typeof event.host !== "string" ||
        !/^[a-z0-9.-]{1,253}$/i.test(event.host)
      ) {
        return jsonError(
          400,
          "INVALID_PREVIEW_DIAGNOSTIC",
          "Evento de diagnóstico inválido",
          {
            expected: {
              source: ["blob", "http"],
              result: ["loaded", "image_error"],
              host: "hostname válido",
            },
            received: event,
          },
        );
      }
      const dimension = (value: unknown) =>
        typeof value === "number" &&
        Number.isInteger(value) &&
        value >= 0 &&
        value <= 100000
          ? value
          : undefined;
      console.info("preview.client", {
        host: event.host,
        source: event.source,
        result: event.result,
        width: dimension(event.width),
        height: dimension(event.height),
      });
      return new Response(null, { status: 204 });
    } catch (err) {
      return jsonError(
        400,
        "INVALID_JSON",
        "JSON inválido em /v2/preview-diagnostics",
        {
          detail: err instanceof Error ? err.message : "Parse error",
        },
      );
    }
  }
  if (path === "/auth/logout" && request.method === "POST") {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?")
      .bind(await hash(token!))
      .run();
    return new Response(null, {
      status: 303,
      headers: { Location: "/", "Set-Cookie": cookie("", 0) },
    });
  }

  if (path === "/v2/studio/recordings") {
    if (request.method === "GET") return studioCatalog(env, request);
    if (request.method === "PUT") {
      const body = await limitedBody(request, 16384);
      return body === null ? new Response(null, {status:413}) : studioCatalog(env, request, body);
    }
  }

  // Jardim uses a single authenticated personal workspace.
  if (path.startsWith("/faith/alexandria/")) {
    return alexandriaRoute(
      request,
      env.DB,
      env.MEDIA,
      "personal",
      request.method === "POST"
        ? await limitedBody(request, 8 * 1024 * 1024)
        : null,
    );
  }
  if (path === "/faith/scriptorium" || path.startsWith("/faith/scriptorium/"))
    return scriptorium(request, env.DB, "personal", env.MEDIA);
  if (path === "/faith/lectio" && ["GET", "POST"].includes(request.method))
    return lectio(
      url,
      env.AI,
      env.DB,
      request.method,
      request.method === "POST"
        ? ((await limitedBody(request, 12000)) ?? "")
        : "",
    );
  if (path === "/faith/saints/image" && request.method === "GET")
    return saintImage(url, env.DB, env.MEDIA);
  if (path === "/faith/saints/calendar" && request.method === "GET")
    return saintCalendar(url, env.DB);
  if (
    (path.startsWith("/faith/") ||
      (path === "/faith" &&
        !request.headers.get("accept")?.includes("text/html"))) &&
    request.method === "GET"
  )
    return faith(url, fetch, env.DB);
  if (
    path.startsWith("/faith/") ||
    (path === "/faith" && request.method !== "GET" && request.method !== "HEAD")
  )
    return jsonError(405, "METHOD_NOT_ALLOWED", "Método inválido", {
      path,
      method: request.method,
    });
  if (path === "/v2/search" && request.method === "GET")
    return searchUnified(env, url, "personal");
  const transcript = path.match(/^\/v2\/transcripts\/([a-f0-9-]{36})(\/retry)?$/i);
  if (transcript && request.method === "GET" && !transcript[2])
    return readAudioTranscript(env, transcript[1]);
  if (transcript && request.method === "POST") {
    if (!audioTranscriptionEnabled(env))
      return jsonError(503, "ASR_DISABLED", "Transcrição indisponível");
    return enqueueAudioTranscript(env, transcript[1], Boolean(transcript[2]));
  }
  if (path === "/v2/ocr/search" && request.method === "GET")
    return searchImageOcr(env, url);
  const ocrImage = path.match(/^\/v2\/ocr\/([a-f0-9-]{36})$/i);
  if (ocrImage && request.method === "GET")
    return readImageOcr(env, ocrImage[1]);
  if (ocrImage && request.method === "POST")
    return enqueueImageOcr(env, ocrImage[1]);
  if (path === "/v2/ocr/status" && request.method === "GET")
    return imageOcrStatus(env);
  const ocrRetry = path.match(/^\/v2\/ocr\/([a-f0-9-]{36})\/retry$/i);
  if (ocrRetry && request.method === "POST")
    return enqueueImageOcr(env, ocrRetry[1], true);
  if (path === "/v2/life/ingest" && request.method === "DELETE") return lifeIngestDelete(env, url);
  if (path === "/v2/life/ingest" && request.method === "GET") return lifeIngestRead(env, url);
  if (path === "/v2/life/ingest" && request.method === "POST") {
    const body = await limitedBody(request, 262144);
    return body === null ? jsonError(413, "PAYLOAD_TOO_LARGE", "Lote geográfico muito grande") : lifeIngestPush(env, body);
  }
  if (path === "/v2/cloud-sync/status" && request.method === "GET")
    return cloudSyncStatus(env);
  if (path === "/v2/cloud-sync/pull" && request.method === "GET")
    return cloudSyncPull(env, url);
  if (path === "/v2/cloud-sync/push" && request.method === "POST") {
    const body = await limitedBody(request, 65536);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Cloud sync payload muito grande", {
          maxBytes: 65536,
        })
      : cloudSyncPush(env, body);
  }
  if (path === "/v2/preferences") {
    if (request.method === "GET") return preferences(env);
    if (request.method === "PUT") {
      const text = await limitedBody(request, 2048);
      return text === null
        ? jsonError(413, "PAYLOAD_TOO_LARGE", "Configuração muito grande", {
            maxBytes: 2048,
          })
        : preferences(env, text);
    }
  }
  if (
    ["/v2/discovery/cities", "/v2/discovery/books"].includes(path) &&
    request.method === "GET"
  )
    return discovery(url);
  if (path === "/v2/intelligence/plan" && request.method === "POST") {
    const body = await limitedBody(request, 4096);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Pedido muito grande", {
          maxBytes: 4096,
        })
      : sophiaPlan(env.AI, env.DB, body);
  }
  if (path === "/v2/intelligence/search" && request.method === "POST") {
    const body = await limitedBody(request, 100000);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Pedido muito grande", {
          maxBytes: 100000,
        })
      : semanticSearch(env.AI, env.DB, body);
  }
  if (path === "/v2/oracle/usage" && request.method === "GET") {
    try {
      return json(await oracleUsage(env.DB));
    } catch {
      return jsonError(503, "ORACLE_USAGE_UNAVAILABLE", "Consumo indisponível");
    }
  }
  if (path === "/v2/oracle/astro" && request.method === "POST") {
    const body = await limitedBody(request, 20000);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Pedido muito grande", {
          maxBytes: 20000,
        })
      : oracle(env.AI, body, env.DB);
  }
  if (path === "/v2/integrations" && request.method === "GET")
    return integrationStatus(env);
  if (path === "/v2/music/acoustic-enrichment" && request.method === "POST") {
    const body = await limitedBody(request, 1024);
    return body === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Lote acústico muito grande")
      : cachedAcousticEnrichment(env.DB, body);
  }
  if (path === "/v2/lastfm/history" && request.method === "GET")
    return lastfmRecentHistory(env, url);
  if (path === "/v2/spotify/history" && request.method === "GET")
    return spotifyRecentHistory(env, url);
  if (path === "/v2/spotify/videos" && request.method === "GET")
    return spotifyVideoDiscovery(env, url);
  if (path === "/v2/spotify/cultural" && request.method === "GET")
    return spotifyCulturalMetadata(env, url);
  if (path === "/v2/spotify/editorial" && request.method === "GET")
    return spotifyEditorialMetadata(env, url);
  if (path === "/v2/spotify/playlist/items" && request.method === "GET")
    return spotifyPlaylistItems(env, url);
  if (path === "/v2/spotify/album" && request.method === "GET")
    return spotifyAlbumMetadata(env, url);
  if (path === "/v2/spotify/artist" && request.method === "GET")
    return spotifyArtistMetadata(env, url);
  if (path === "/v2/spotify/track" && request.method === "GET")
    return spotifyTrackMetadata(env, url);
  if (path === "/v2/spotify/start" && request.method === "POST")
    return spotifyStart(env);
  if (path === "/v2/spotify/sync" && request.method === "POST")
    return syncSpotify(env);
  if (path === "/v2/spotify" && request.method === "DELETE")
    return disconnectSpotify(env);
  if (path === "/v2/tmdb/imdb" && request.method === "GET")
    return tmdbByImdb(env, url);
  if (path === "/v2/tmdb/search" && request.method === "GET")
    return searchTmdb(env, url);
  if (
    ["/v2/weather", "/v2/weather/search"].includes(path) &&
    request.method === "GET"
  )
    return weather(url);
  if (path === "/v2/capsules") {
    if (request.method === "GET") return listCapsules(env);
    if (request.method === "POST") {
      const text = await limitedBody(request, 4 * 1024 * 1024);
      return text === null
        ? jsonError(413, "PAYLOAD_TOO_LARGE", "Cápsula muito grande", {
            maxBytes: 4 * 1024 * 1024,
          })
        : sealCapsule(env, text);
    }
  }
  const card = path.match(/^\/v2\/capsules\/([a-f0-9-]{36})\/card\.svg$/);
  if (card && request.method === "GET")
    return capsuleCard(env, card[1], url.searchParams.get("format") || "og");
  const capsule = path.match(/^\/v2\/capsules\/([a-f0-9-]{36})$/);
  if (capsule && request.method === "GET") return readCapsule(env, capsule[1]);
  const lifeMedia = path.match(/^\/v2\/life\/media\/([a-f0-9-]{36})(\/original)?$/);
  if (lifeMedia)
    return media(request, env, lifeMedia[1], Boolean(lifeMedia[2]), true);
  const originalMedia = path.match(/^\/v2\/media\/([a-f0-9-]{36})\/original$/);
  if (originalMedia) return media(request, env, originalMedia[1], true);
  const artifact = path.match(/^\/v2\/media\/([a-f0-9-]{36})$/);
  if (artifact) {
    const response = await media(request, env, artifact[1]);
    if (request.method === "PUT" && response.ok) {
      try {
        await enqueueImageOcr(env, artifact[1]);
      } catch {
        // The attachment remains available; scheduled backfill recovers queue insertion.
        console.warn("ocr.enqueue_failed");
      }
    }
    return response;
  }
  if (path === "/v2/mutations" && request.method === "POST") {
    const text = await limitedBody(request, 4 * 1024 * 1024);
    return text === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Alteração muito grande", {
          maxBytes: 4 * 1024 * 1024,
        })
      : mutate(env, text);
  }
  if (path === "/v2/sync/pull" && request.method === "GET") {
    const rawCursor = url.searchParams.get("cursor") || "0";
    const cursor = Number(rawCursor);
    if (!Number.isSafeInteger(cursor) || cursor < 0)
      return jsonError(400, "INVALID_CURSOR", "Cursor inválido", {
        receivedCursor: rawCursor,
        expected: "inteiro >= 0",
      });
    return revisionPage(env, cursor);
  }
  const revisions = path.match(/^\/v2\/memories\/([a-f0-9-]{36})\/revisions$/);
  if (revisions && request.method === "GET") return history(env, revisions[1]);
  if (path === "/v1/devices") {
    const text =
      request.method === "POST" ? await limitedBody(request, 2048) : "";
    return text === null
      ? jsonError(413, "PAYLOAD_TOO_LARGE", "Pedido muito grande", {
          maxBytes: 2048,
        })
      : devices(request, env, text);
  }
  const revoke = path.match(/^\/v1\/devices\/([a-f0-9-]{36})$/);
  if (revoke && request.method === "DELETE") {
    await env.DB.prepare("UPDATE capture_devices SET revoked_at=? WHERE id=?")
      .bind(new Date().toISOString(), revoke[1])
      .run();
    return json({ ok: true });
  }
  if (path === "/v1/sync/push" && request.method === "POST") {
    const text = await limitedBody(request, 1048576);
    if (text === null)
      return jsonError(413, "PAYLOAD_TOO_LARGE", "Lote muito grande", {
        maxBytes: 1048576,
      });
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch (err) {
      return jsonError(400, "INVALID_JSON", "JSON inválido em /v1/sync/push", {
        detail: err instanceof Error ? err.message : "Parse error",
      });
    }
    const parsed = Push.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        400,
        "INVALID_SYNC_BATCH",
        "Lote inválido em /v1/sync/push",
        {
          issues: parsed.error.issues.slice(0, 15),
        },
      );
    }
    const statements = parsed.data.operations.map(
      ({ operationId, memory: m }) =>
        env.DB.prepare(
          "INSERT INTO memories(id,operation_id,title,body,tags,created_at,rich_document) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
        ).bind(
          m.id,
          operationId,
          m.title,
          m.body,
          JSON.stringify(m.tags),
          m.createdAt,
          m.richDocument ? JSON.stringify(m.richDocument) : null,
        ),
    );
    // Insert-only records preserve the first accepted memory; retries cannot overwrite it.
    await env.DB.batch(statements);
    // ORM queries share the versioned schema; native batch writes retain D1's atomic retry semantics.
    const accepted = await findReceipts(
      env.DB,
      parsed.data.operations.map((op) => op.memory.id),
    );
    const receipts = new Map(accepted.map((row) => [row.id, row.operationId]));
    const acknowledged = parsed.data.operations
      .filter((op) => receipts.get(op.memory.id) === op.operationId)
      .map((op) => op.operationId);
    return json({ acknowledged });
  }
  if (
    ["/v1/memories", "/v1/sync/pull", "/v1/sync/bootstrap"].includes(path) &&
    request.method === "GET"
  ) {
    // Bootstrap always starts at zero; keep /v1/memories for already deployed clients.
    const rawCursor = url.searchParams.get("cursor") || "0";
    const cursor = path === "/v1/sync/bootstrap" ? 0 : Number(rawCursor);
    if (!Number.isSafeInteger(cursor) || cursor < 0)
      return jsonError(400, "INVALID_CURSOR", "Cursor inválido", {
        receivedCursor: rawCursor,
        expected: "inteiro >= 0",
      });
    const rows = await env.DB.prepare(
      "SELECT rowid AS sequence,* FROM memories WHERE rowid>? ORDER BY rowid LIMIT 100",
    )
      .bind(cursor)
      .all<{
        sequence: number;
        id: string;
        title: string;
        body: string;
        tags: string;
        created_at: string;
        rich_document: string | null;
      }>();
    return json({
      memories: rows.results.map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        tags: JSON.parse(r.tags),
        createdAt: r.created_at,
        ...(r.rich_document
          ? { richDocument: JSON.parse(r.rich_document) }
          : {}),
      })),
      cursor: rows.results.at(-1)?.sequence || cursor,
      hasMore: rows.results.length === 100,
    });
  }
  if (path.startsWith("/v1/") || path.startsWith("/v2/"))
    return jsonError(404, "ROUTE_NOT_FOUND", "Rota não encontrada", {
      path,
      method: request.method,
    });
  if (request.method !== "GET" && request.method !== "HEAD")
    return jsonError(405, "METHOD_NOT_ALLOWED", "Método inválido", {
      path,
      method: request.method,
    });
  const asset =
    assets[path] || (path.includes(".") ? null : assets["/index.html"]);
  return asset
    ? new Response(
        request.method === "HEAD"
          ? null
          : asset.type === "image/png" || asset.type === "application/wasm"
            ? Uint8Array.from(atob(asset.body), (c) => c.charCodeAt(0))
            : asset.body,
        {
          headers: {
            "Content-Type": asset.type,
            ...(asset === assets["/index.html"]
              ? { "X-Jardim-Shell": "1" }
              : {}),
          },
        },
      )
    : new Response("Não encontrado", { status: 404 });
}

export async function limitedBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  let length = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const joined = new Uint8Array(length);
  let offset = 0;
  for (const c of chunks) {
    joined.set(c, offset);
    offset += c.length;
  }
  return new TextDecoder().decode(joined);
}

import { runImageOcr } from "./image-ocr-runner";
import { runAudioTranscripts } from "./audio-transcript-runner";

export function createWorker(reportFailure: FailureReporter = () => undefined) {
  return {
    async scheduled(
      _controller: ScheduledController,
      env: Env,
      _ctx?: ExecutionContext,
    ) {
      try {
        await enrichCapturedPages(env);
      } catch (err) {
        console.error("metadata.scheduled_failed");
        reportFailure("metadata", err);
      }
      try {
        await processMediaEnrichment(env);
      } catch (err) {
        console.warn("media.enrichment_failed");
        reportFailure("media", err);
      }
      try {
        await runImageOcr(env, reportFailure);
      } catch (err) {
        console.warn("image.ocr_scheduled_failed");
        reportFailure("ocr", err);
      }
      try {
        await runAudioTranscripts(env);
      } catch (err) {
        console.warn("audio.transcript_scheduled_failed");
        reportFailure("media", err);
      }
      const connected = await env.DB.prepare(
        "SELECT 1 FROM integration_tokens WHERE provider=?",
      )
        .bind("spotify")
        .first();
      if (!connected) return;
      try {
        const result = await syncSpotify(env);
        if (!result.ok) throw new Error("Spotify sync failed");
        console.info("spotify.scheduled_sync", await result.json());
      } catch {
        console.error("spotify.scheduled_sync_failed");
        throw new Error("Scheduled Spotify sync failed");
      }
    },
    async fetch(request: Request, env: Env, _ctx?: ExecutionContext) {
      const requestId = crypto.randomUUID();
      const requestContext = requestDiagnostics(request);
      const url = new URL(request.url);
      let response: Response;
      let reportedFailure = false;
      try {
        response = await handle(request, env);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(
          JSON.stringify({
            event: "request_failed",
            requestId,
            path: url.pathname,
            method: request.method,
            error: message,
          }),
        );
        reportFailure("request", err, requestId, requestContext);
        reportedFailure = true;
        response = jsonError(
          500,
          "INTERNAL_ERROR",
          "Não foi possível concluir. Tente novamente.",
          {
            requestId,
            path: url.pathname,
            method: request.method,
            detail: message,
          },
        );
      }
      if (response.status >= 500 && !reportedFailure) {
        reportFailure(
          "response",
          new Error(`Worker returned HTTP ${response.status}`),
          requestId,
          { ...requestContext, http_status: String(response.status) },
        );
      }
      const result = new Response(response.body, response);
      // Renew only authenticated HTML navigations, never failed requests or logout.
      if (
        request.method === "GET" &&
        result.ok &&
        result.headers.has("X-Jardim-Shell")
      ) {
        const token = sessionToken(request);
        if (token) {
          try {
            const now = Date.now();
            const renewal = await env.DB.prepare(
              "UPDATE sessions SET expires_at=? WHERE token_hash=? AND expires_at>? AND expires_at<?",
            )
              .bind(
                now + SESSION_AGE_SECONDS * 1000,
                await hash(token),
                now,
                now + (SESSION_AGE_SECONDS - 86400) * 1000,
              )
              .run();
            if (renewal.meta.changes > 0)
              result.headers.set("Set-Cookie", cookie(token));
          } catch (err) {
            // A temporary renewal failure must not invalidate an authenticated response.
            console.warn("session.renewal_failed");
            reportFailure("session", err, requestId, requestContext);
          }
        }
      }
      result.headers.set("X-Request-ID", requestId);
      result.headers.set("Cache-Control", "no-store");
      result.headers.set("X-Content-Type-Options", "nosniff");
      result.headers.set("Referrer-Policy", "same-origin");
      result.headers.set("X-Frame-Options", "DENY");
      result.headers.set(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://open.spotify.com; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://image.tmdb.org https://covers.openlibrary.org https://pbs.twimg.com; font-src 'self' data:; media-src 'self' blob: https://video.twimg.com; connect-src 'self' https://errors.migos.club; frame-src https://open.spotify.com https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      return result;
    },
  } satisfies ExportedHandler<Env>;
}

export default createWorker();
