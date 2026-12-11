import { publishEntry, readPublication } from './publications';
import { reportFailure } from './observability';
import { persistLinkPreview, readPreviewAsset } from './preview-assets';
import { enrichCapturedPages } from './page-metadata-jobs';
import { tmdbByImdb } from './tmdb';
import { cloudSyncStatus, cloudSyncPull, cloudSyncPush } from './cloud-sync';
import { publishAutomatedDiary, downloadAutomatedDiary } from './automated-diary';
import { sophiaPlan } from './sophia';
import { semanticSearch } from './intelligence';
import { oracleUsage } from './oracle-usage';
import { oracle } from './oracle';
import { discovery } from './discovery';
import { ingestInbox, listInbox, decideInbox } from './inbox';
import { linkPreview, linkThumbnail } from './link-preview';
import { lectio } from './lectio';
import { faith } from './faith';
import { alexandriaRoute } from './alexandria/route';
import { scriptorium } from './scriptorium';
import { publishFaith } from './faith-publications';
import { saintCalendar } from './saints-calendar';
import { saintImage } from './saints-image';
import { preferences } from './preferences';
import {
  integrationStatus,
  spotifyStart,
  spotifyCallback,
  syncSpotify,
  spotifyTrackMetadata,
  spotifyRecentHistory,
  lastfmRecentHistory,
  disconnectSpotify,
  searchTmdb,
} from './integrations';
import { weather } from './weather';
import { sealCapsule, listCapsules, readCapsule, capsuleCard } from './capsules';
import { media } from './media';
import { mutate, revisionPage, history } from './revisions';
import { ingest, devices } from './capture';
import { ingestCulturalPlays, listCulturalPlays } from './cultural-import';
import { activityList, activityOverview } from './activity';
import { Push } from '@rodkisten/jardim-contracts';
import { findReceipts, findSession } from '@rodkisten/jardim-database';
import { cookie, equalSecret, hash, sessionToken, SESSION_AGE_SECONDS } from './auth';
import { loginPage } from './login';
import { assets } from './assets.generated';
const json = (data: unknown, status = 200) => Response.json(data, { status });
async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url),
    path = url.pathname;
  if (path === '/health') return json({ ok: true, service: 'jardim' });
  if (!env.JARDIM_PASSWORD) return json({ error: 'Serviço não configurado' }, 503);
  if (path === '/v2/spotify/callback' && request.method === 'GET') return spotifyCallback(env, url);
  // GM_xmlhttpRequest uses an explicit scoped token and does not rely on the web session cookie.
  if (path === '/v1/events/batch' && request.method === 'POST') {
    const text = await limitedBody(request, 65536);
    return text === null ? json({ error: 'Lote muito grande' }, 413) : ingest(request, env, text);
  }
  if (path === '/v2/inbox/events' && request.method === 'POST') {
    const text = await limitedBody(request, 8192);
    return text === null ? json({ error: 'Too large' }, 413) : ingestInbox(request, env, text);
  }
  if (
    ['/v2/faith/publications', '/faith/publications'].includes(path) &&
    request.method === 'POST'
  ) {
    const serviceKey = (env as Env & { JARDIM_AUTOMATION_TOKEN?: string }).JARDIM_AUTOMATION_TOKEN;
    if (!serviceKey) return json({ error: 'Publicação automática não configurada' }, 503);
    const supplied = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!supplied || !(await equalSecret(supplied, serviceKey)))
      return json({ error: 'Autenticação necessária' }, 401);
    const body = await limitedBody(request, 131072);
    return body === null
      ? json({ error: 'Publicação muito grande' }, 413)
      : publishFaith(env, body);
  }
  // Service-authenticated publication is independent from browser sessions and CORS origins.
  const automation = path.match(/^\/v2\/diary\/automated\/(\d{4}-\d{2}-\d{2})\/(morning|evening)$/);
  if (automation) {
    if (request.method !== 'PUT') return json({ error: 'Método inválido' }, 405);
    const serviceKey = (env as Env & { JARDIM_AUTOMATION_TOKEN?: string }).JARDIM_AUTOMATION_TOKEN;
    if (!serviceKey) return json({ error: 'Publicação automática não configurada' }, 503);
    const supplied = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!supplied || !(await equalSecret(supplied, serviceKey)))
      return json({ error: 'Autenticação necessária' }, 401);
    const body = await limitedBody(request, 131072);
    return body === null
      ? json({ error: 'Publicação muito grande' }, 413)
      : publishAutomatedDiary(env, automation[1], automation[2] as 'morning' | 'evening', body);
  }
  const publication = path.match(/^\/v2\/publications\/([a-z0-9][a-z0-9-]{0,79})$/);
  if (publication) {
    const serviceKey = (env as Env & { JARDIM_AUTOMATION_TOKEN?: string }).JARDIM_AUTOMATION_TOKEN;
    if (!serviceKey) return json({ error: 'Publicação automática não configurada' }, 503);
    const supplied = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!supplied || !(await equalSecret(supplied, serviceKey)))
      return json({ error: 'Autenticação necessária' }, 401);
    if (request.method === 'GET') return readPublication(env, publication[1]);
    if (request.method !== 'PUT') return json({ error: 'Método inválido' }, 405);
    const body = await limitedBody(request, 524288);
    return body === null
      ? json({ error: 'Publicação muito grande' }, 413)
      : publishEntry(env, publication[1], body);
  }
  // Same-origin writes protect the password session against cross-site form submissions.
  if (!['GET', 'HEAD'].includes(request.method) && request.headers.get('origin') !== url.origin)
    return json({ error: 'Origem inválida' }, 403);
  if (path === '/auth/login' && request.method === 'POST') {
    if (Number(request.headers.get('content-length') || 0) > 2048)
      return json({ error: 'Pedido muito grande' }, 413);
    const ip = await hash(request.headers.get('CF-Connecting-IP') || 'local');
    const now = Date.now();
    await env.DB.prepare(
      'INSERT INTO login_attempts(ip_hash, attempts, window_start) VALUES(?,1,?) ON CONFLICT(ip_hash) DO UPDATE SET attempts=CASE WHEN window_start < ? THEN 1 ELSE attempts+1 END, window_start=CASE WHEN window_start < ? THEN excluded.window_start ELSE window_start END',
    )
      .bind(ip, now, now - 900000, now - 900000)
      .run();
    const attempt = await env.DB.prepare('SELECT attempts FROM login_attempts WHERE ip_hash=?')
      .bind(ip)
      .first<{ attempts: number }>();
    if ((attempt?.attempts || 0) > 10)
      return new Response('Muitas tentativas. Aguarde 15 minutos.', {
        status: 429,
        headers: { 'Retry-After': '900' },
      });
    const text = await limitedBody(request, 2048);
    if (text === null) return json({ error: 'Pedido muito grande' }, 413);
    const password = new URLSearchParams(text).get('password') || '';
    if (!(await equalSecret(password, env.JARDIM_PASSWORD)))
      return new Response(loginPage(true), {
        status: 401,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    await env.DB.batch([
      env.DB.prepare('INSERT INTO sessions(token_hash,expires_at) VALUES(?,?)').bind(
        await hash(token),
        now + SESSION_AGE_SECONDS * 1000,
      ),
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    ]);
    return new Response(null, {
      status: 303,
      headers: { Location: '/', 'Set-Cookie': cookie(token) },
    });
  }
  // The installer contains no account data or credentials and must remain available for userscript updates.
  if (
    [
      '/downloads/jardim-youtube.user.js',
      '/sw.js',
      '/manifest.webmanifest',
      '/icon.svg',
      '/icon-180.png',
      '/icon-192.png',
      '/icon-512.png',
      '/theme.js',
      '/theme.css',
    ].includes(path) &&
    request.method === 'GET'
  ) {
    const asset = assets[path];
    return asset
      ? new Response(
          asset.type === 'image/png' || asset.type === 'application/wasm'
            ? Uint8Array.from(atob(asset.body), (c) => c.charCodeAt(0))
            : asset.body,
          { headers: { 'Content-Type': asset.type } },
        )
      : new Response('Não encontrado', { status: 404 });
  }
  const token = sessionToken(request);
  const session = token ? await findSession(env.DB, await hash(token), Date.now()) : null;
  if (!session)
    return path.startsWith('/v1/') || path.startsWith('/v2/') || path.startsWith('/faith/')
      ? json({ error: 'Autenticação necessária' }, 401)
      : new Response(loginPage(), {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
  const automatedTxt = path.match(
    /^\/v2\/diary\/automated\/(\d{4}-\d{2}-\d{2})\/(morning|evening)\.txt$/,
  );
  if (automatedTxt && request.method === 'GET')
    return downloadAutomatedDiary(env, automatedTxt[1], automatedTxt[2] as 'morning' | 'evening');
  if (path === '/v2/cultural-import' && request.method === 'GET')
    return listCulturalPlays(env, url);
  if (path === '/v2/cultural-import' && request.method === 'POST') {
    const body = await limitedBody(request, 524288);
    return body === null ? json({ error: 'Too large' }, 413) : ingestCulturalPlays(env, body);
  }
  if (path === '/v2/activity' && request.method === 'GET') return activityList(env, url);
  if (path === '/v2/activity/overview' && request.method === 'GET') return activityOverview(env);
  if (path === '/v2/inbox' && request.method === 'GET') return listInbox(env);
  const inboxDecision = path.match(/^\/v2\/inbox\/([a-f0-9-]{36})$/);
  if (inboxDecision && request.method === 'POST') {
    const text = await limitedBody(request, 1024);
    return text === null
      ? json({ error: 'Too large' }, 413)
      : decideInbox(env, inboxDecision[1], text);
  }
  const previewAsset = path.match(/^\/v2\/preview-assets\/([a-f0-9]{64})$/);
  if (previewAsset && ['GET', 'HEAD'].includes(request.method))
    return readPreviewAsset(request, env, previewAsset[1]);
  if (path === '/v2/link-preview' && request.method === 'GET')
    return persistLinkPreview(env, await linkPreview(url));
  if (path === '/v2/link-thumbnail' && request.method === 'GET') return linkThumbnail(url);
  if (path === '/v2/preview-diagnostics' && request.method === 'POST') {
    const body = await limitedBody(request, 1024);
    if (body === null) return json({ error: 'Too large' }, 413);
    try {
      const event = JSON.parse(body);
      if (
        !event ||
        !['blob', 'http'].includes(event.source) ||
        !['loaded', 'image_error'].includes(event.result) ||
        typeof event.host !== 'string' ||
        !/^[a-z0-9.-]{1,253}$/i.test(event.host)
      )
        return json({ error: 'Invalid event' }, 400);
      const dimension = (value: unknown) =>
        typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100000
          ? value
          : undefined;
      console.info('preview.client', {
        host: event.host,
        source: event.source,
        result: event.result,
        width: dimension(event.width),
        height: dimension(event.height),
      });
      return new Response(null, { status: 204 });
    } catch {
      return json({ error: 'Invalid event' }, 400);
    }
  }
  if (path === '/auth/logout' && request.method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?')
      .bind(await hash(token!))
      .run();
    return new Response(null, {
      status: 303,
      headers: { Location: '/', 'Set-Cookie': cookie('', 0) },
    });
  }
  // Jardim uses a single authenticated personal workspace.
  if (path.startsWith('/faith/alexandria/')) {
    return alexandriaRoute(request, env.DB, env.MEDIA, 'personal',
      request.method === 'POST' ? await limitedBody(request, 8 * 1024 * 1024) : null);
  }
  if (path === '/faith/scriptorium' || path.startsWith('/faith/scriptorium/'))
    return scriptorium(request, env.DB, 'personal', env.MEDIA);
  if (path === '/faith/lectio' && ['GET', 'POST'].includes(request.method))
    return lectio(
      url,
      env.AI,
      env.DB,
      request.method,
      request.method === 'POST' ? ((await limitedBody(request, 12000)) ?? '') : '',
    );
  if (path === '/faith/saints/image' && request.method === 'GET')
    return saintImage(url, env.DB, env.MEDIA);
  if (path === '/faith/saints/calendar' && request.method === 'GET')
    return saintCalendar(url, env.DB);
  if (
    (path.startsWith('/faith/') ||
      (path === '/faith' && !request.headers.get('accept')?.includes('text/html'))) &&
    request.method === 'GET'
  )
    return faith(url, fetch, env.DB);
  if (
    path.startsWith('/faith/') ||
    (path === '/faith' && request.method !== 'GET' && request.method !== 'HEAD')
  )
    return json({ error: 'Método inválido' }, 405);
  if (path === '/v2/cloud-sync/status' && request.method === 'GET') return cloudSyncStatus(env);
  if (path === '/v2/cloud-sync/pull' && request.method === 'GET') return cloudSyncPull(env, url);
  if (path === '/v2/cloud-sync/push' && request.method === 'POST') {
    const body = await limitedBody(request, 65536);
    return body === null ? json({ error: 'Too large' }, 413) : cloudSyncPush(env, body);
  }
  if (path === '/v2/preferences') {
    if (request.method === 'GET') return preferences(env);
    if (request.method === 'PUT') {
      const text = await limitedBody(request, 2048);
      return text === null
        ? json({ error: 'Configuração muito grande' }, 413)
        : preferences(env, text);
    }
  }
  if (['/v2/discovery/cities', '/v2/discovery/books'].includes(path) && request.method === 'GET')
    return discovery(url);
  if (path === '/v2/intelligence/plan' && request.method === 'POST') {
    const body = await limitedBody(request, 4096);
    return body === null
      ? json({ error: 'Pedido muito grande' }, 413)
      : sophiaPlan(env.AI, env.DB, body);
  }
  if (path === '/v2/intelligence/search' && request.method === 'POST') {
    const body = await limitedBody(request, 100000);
    return body === null
      ? json({ error: 'Pedido muito grande' }, 413)
      : semanticSearch(env.AI, env.DB, body);
  }
  if (path === '/v2/oracle/usage' && request.method === 'GET') {
    try {
      return json(await oracleUsage(env.DB));
    } catch {
      return json({ error: 'Consumo indisponível' }, 503);
    }
  }
  if (path === '/v2/oracle/astro' && request.method === 'POST') {
    const body = await limitedBody(request, 20000);
    return body === null
      ? json({ error: 'Pedido muito grande' }, 413)
      : oracle(env.AI, body, env.DB);
  }
  if (path === '/v2/integrations' && request.method === 'GET') return integrationStatus(env);
  if (path === '/v2/lastfm/history' && request.method === 'GET')
    return lastfmRecentHistory(env, url);
  if (path === '/v2/spotify/history' && request.method === 'GET')
    return spotifyRecentHistory(env, url);
  if (path === '/v2/spotify/track' && request.method === 'GET')
    return spotifyTrackMetadata(env, url);
  if (path === '/v2/spotify/start' && request.method === 'POST') return spotifyStart(env);
  if (path === '/v2/spotify/sync' && request.method === 'POST') return syncSpotify(env);
  if (path === '/v2/spotify' && request.method === 'DELETE') return disconnectSpotify(env);
  if (path === '/v2/tmdb/imdb' && request.method === 'GET') return tmdbByImdb(env, url);
  if (path === '/v2/tmdb/search' && request.method === 'GET') return searchTmdb(env, url);
  if (['/v2/weather', '/v2/weather/search'].includes(path) && request.method === 'GET')
    return weather(url);
  if (path === '/v2/capsules') {
    if (request.method === 'GET') return listCapsules(env);
    if (request.method === 'POST') {
      const text = await limitedBody(request, 4 * 1024 * 1024);
      return text === null ? json({ error: 'Cápsula muito grande' }, 413) : sealCapsule(env, text);
    }
  }
  const card = path.match(/^\/v2\/capsules\/([a-f0-9-]{36})\/card\.svg$/);
  if (card && request.method === 'GET')
    return capsuleCard(env, card[1], url.searchParams.get('format') || 'og');
  const capsule = path.match(/^\/v2\/capsules\/([a-f0-9-]{36})$/);
  if (capsule && request.method === 'GET') return readCapsule(env, capsule[1]);
  const originalMedia = path.match(/^\/v2\/media\/([a-f0-9-]{36})\/original$/);
  if (originalMedia) return media(request, env, originalMedia[1], true);
  const artifact = path.match(/^\/v2\/media\/([a-f0-9-]{36})$/);
  if (artifact) return media(request, env, artifact[1]);
  if (path === '/v2/mutations' && request.method === 'POST') {
    const text = await limitedBody(request, 4 * 1024 * 1024);
    return text === null ? json({ error: 'Alteração muito grande' }, 413) : mutate(env, text);
  }
  if (path === '/v2/sync/pull' && request.method === 'GET') {
    const cursor = Number(url.searchParams.get('cursor') || 0);
    if (!Number.isSafeInteger(cursor) || cursor < 0) return json({ error: 'Cursor inválido' }, 400);
    return revisionPage(env, cursor);
  }
  const revisions = path.match(/^\/v2\/memories\/([a-f0-9-]{36})\/revisions$/);
  if (revisions && request.method === 'GET') return history(env, revisions[1]);
  if (path === '/v1/devices') {
    const text = request.method === 'POST' ? await limitedBody(request, 2048) : '';
    return text === null
      ? json({ error: 'Pedido muito grande' }, 413)
      : devices(request, env, text);
  }
  const revoke = path.match(/^\/v1\/devices\/([a-f0-9-]{36})$/);
  if (revoke && request.method === 'DELETE') {
    await env.DB.prepare('UPDATE capture_devices SET revoked_at=? WHERE id=?')
      .bind(new Date().toISOString(), revoke[1])
      .run();
    return json({ ok: true });
  }
  if (path === '/v1/sync/push' && request.method === 'POST') {
    const text = await limitedBody(request, 1048576);
    if (text === null) return json({ error: 'Lote muito grande' }, 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: 'JSON inválido' }, 400);
    }
    const parsed = Push.safeParse(body);
    if (!parsed.success) return json({ error: 'Lote inválido' }, 400);
    const statements = parsed.data.operations.map(({ operationId, memory: m }) =>
      env.DB.prepare(
        'INSERT INTO memories(id,operation_id,title,body,tags,created_at,rich_document) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING',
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
    ['/v1/memories', '/v1/sync/pull', '/v1/sync/bootstrap'].includes(path) &&
    request.method === 'GET'
  ) {
    // Bootstrap always starts at zero; keep /v1/memories for already deployed clients.
    const cursor = path === '/v1/sync/bootstrap' ? 0 : Number(url.searchParams.get('cursor') || 0);
    if (!Number.isSafeInteger(cursor) || cursor < 0) return json({ error: 'Cursor inválido' }, 400);
    const rows = await env.DB.prepare(
      'SELECT rowid AS sequence,* FROM memories WHERE rowid>? ORDER BY rowid LIMIT 100',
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
        ...(r.rich_document ? { richDocument: JSON.parse(r.rich_document) } : {}),
      })),
      cursor: rows.results.at(-1)?.sequence || cursor,
      hasMore: rows.results.length === 100,
    });
  }
  if (path.startsWith('/v1/') || path.startsWith('/v2/'))
    return json({ error: 'Rota não encontrada' }, 404);
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return json({ error: 'Método inválido' }, 405);
  const asset = assets[path] || (path.includes('.') ? null : assets['/index.html']);
  return asset
    ? new Response(
        request.method === 'HEAD'
          ? null
          : asset.type === 'image/png' || asset.type === 'application/wasm'
            ? Uint8Array.from(atob(asset.body), (c) => c.charCodeAt(0))
            : asset.body,
        {
          headers: {
            'Content-Type': asset.type,
            ...(asset === assets['/index.html'] ? { 'X-Jardim-Shell': '1' } : {}),
          },
        },
      )
    : new Response('Não encontrado', { status: 404 });
}
export async function limitedBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return '';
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
export default {
  async scheduled(_controller: ScheduledController, env: Env, ctx?: ExecutionContext) {
    try {
      await enrichCapturedPages(env);
    } catch {
      console.error('metadata.scheduled_failed');
      ctx?.waitUntil(reportFailure(env, 'metadata'));
    }
    const connected = await env.DB.prepare('SELECT 1 FROM integration_tokens WHERE provider=?')
      .bind('spotify')
      .first();
    if (!connected) return;
    try {
      const result = await syncSpotify(env);
      if (!result.ok) throw new Error('Spotify sync failed');
      console.info('spotify.scheduled_sync', await result.json());
    } catch {
      console.error('spotify.scheduled_sync_failed');
      ctx?.waitUntil(reportFailure(env, 'spotify'));
      throw new Error('Scheduled Spotify sync failed');
    }
  },
  async fetch(request: Request, env: Env, ctx?: ExecutionContext) {
    const requestId = crypto.randomUUID();
    let response: Response;
    try {
      response = await handle(request, env);
    } catch {
      console.error(
        JSON.stringify({ event: 'request_failed', path: new URL(request.url).pathname }),
      );
      ctx?.waitUntil(reportFailure(env, 'request', requestId));
      response = json({ error: 'Não foi possível concluir. Tente novamente.' }, 500);
    }
    const result = new Response(response.body, response);
    // Renew only authenticated HTML navigations, never failed requests or logout.
    if (request.method === 'GET' && result.ok && result.headers.has('X-Jardim-Shell')) {
      const token = sessionToken(request);
      if (token) {
        try {
          const now = Date.now();
          const renewal = await env.DB.prepare(
            'UPDATE sessions SET expires_at=? WHERE token_hash=? AND expires_at>? AND expires_at<?',
          )
            .bind(
              now + SESSION_AGE_SECONDS * 1000,
              await hash(token),
              now,
              now + (SESSION_AGE_SECONDS - 86400) * 1000,
            )
            .run();
          if (renewal.meta.changes > 0) result.headers.set('Set-Cookie', cookie(token));
        } catch {
          // A temporary renewal failure must not invalidate an authenticated response.
          console.warn('session.renewal_failed');
          ctx?.waitUntil(reportFailure(env, 'session', requestId));
        }
      }
    }
    result.headers.set('X-Request-ID', requestId);
    result.headers.set('Cache-Control', 'no-store');
    result.headers.set('X-Content-Type-Options', 'nosniff');
    result.headers.set('Referrer-Policy', 'same-origin');
    result.headers.set('X-Frame-Options', 'DENY');
    result.headers.set(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://open.spotify.com; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://image.tmdb.org https://covers.openlibrary.org; font-src 'self' data:; media-src 'self' blob:; connect-src 'self' https://errors.migos.club; frame-src https://open.spotify.com https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    return result;
  },
} satisfies ExportedHandler<Env>;
