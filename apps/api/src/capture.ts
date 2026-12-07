import { z } from '@rodkisten/jardim-contracts';
import { hash } from './auth';
import { youtubeVideo } from '@rodkisten/jardim-capture';
const MediaMetadata = z
  .object({
    originalTitle: z.string().max(4096).optional(),
    titleType: z.string().max(4096).optional(),
    imdbRating: z.number().min(0).max(10).optional(),
    runtimeMinutes: z.number().int().min(1).max(100000).optional(),
    year: z.number().int().min(1800).max(2200).optional(),
    genres: z.array(z.string().max(4096)).max(2048).optional(),
    directors: z.array(z.string().max(4096)).max(2048).optional(),
    votes: z.number().int().nonnegative().optional(),
    releaseDate: z.iso.date().optional(),
    addedDate: z.iso.date().optional(),
    ratedDate: z.iso.date().optional(),
  })
  .strict();
const Event = z
  .object({
    id: z.uuid(),
    title: z.string().trim().min(1).max(160),
    observedAt: z.iso.datetime(),
    url: z.string().max(256),
    source: z.enum(['google_my_activity', 'youtube_history', 'imdb', 'netflix']).optional(),
    product: z.string().trim().min(1).max(80).optional(),
    detail: z.string().trim().min(1).max(500).optional(),
    isPotentiallyTruncated: z.boolean().optional(),
    mediaMetadata: MediaMetadata.optional(),
  })
  .strict();
const Batch = z.object({ events: z.array(Event).min(1).max(25) }).strict();

/** Device credentials authorize append-only capture, never reading the private diary. */
export async function ingest(request: Request, env: Env, text: string) {
  const token = request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) return Response.json({ error: 'Dispositivo não autorizado' }, { status: 401 });
  const device = await env.DB.prepare(
    'SELECT id FROM capture_devices WHERE token_hash=? AND revoked_at IS NULL',
  )
    .bind(await hash(token))
    .first<{ id: string }>();
  if (!device) return Response.json({ error: 'Dispositivo revogado ou inválido' }, { status: 401 });
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return Response.json({ error: 'JSON inválido' }, { status: 400 });
  }
  const parsed = Batch.safeParse(input);
  if (!parsed.success) return Response.json({ error: 'Eventos inválidos' }, { status: 400 });
  const events = parsed.data.events.map((event) => ({
    ...event,
    video:
      event.source === 'google_my_activity' && event.product?.toLowerCase() !== 'youtube'
        ? null
        : youtubeVideo(event.url),
  }));
  if (
    events.some((event) => {
      if (event.mediaMetadata && event.source !== 'imdb') return true;
      if (Date.parse(event.observedAt) > Date.now() + 300000) return true;
      if (event.source === 'imdb')
        return (
          event.product !== 'IMDb' ||
          !event.detail ||
          !/^https:\/\/www\.imdb\.com\/title\/tt\d+\/$/.test(event.url)
        );
      if (event.source === 'netflix')
        return (
          event.product !== 'Netflix' ||
          !event.detail ||
          !/^https:\/\/www\.netflix\.com\/(viewingactivity|watch\/\d+)$/.test(event.url)
        );
      if (event.source === 'youtube_history')
        return (
          !event.product ||
          !event.detail ||
          (event.url !== 'https://myactivity.google.com/myactivity' && !event.video)
        );
      if (event.source !== 'google_my_activity')
        return !event.video || Boolean(event.product || event.detail);
      if (!event.product || !event.detail) return true;
      try {
        const url = new URL(event.url);
        return (
          url.protocol !== 'https:' ||
          Boolean(url.username || url.password || (!event.video && url.search) || url.hash)
        );
      } catch {
        return true;
      }
    })
  )
    return Response.json({ error: 'Origem ou atividade inválida' }, { status: 400 });
  const alreadyStored = new Set<string>();
  for (const event of events) {
    if (
      event.source &&
      (await env.DB.prepare('SELECT id FROM activity_records WHERE id=?').bind(event.id).first())
    )
      alreadyStored.add(event.id);
  }
  const statements: D1PreparedStatement[] = [];
  const receivedAt = new Date().toISOString();
  for (const event of events) {
    // A stable event UUID is also the memory/operation ID. Atomic inserts make lost receipts safe to retry.
    statements.push(
      env.DB.prepare(
        'INSERT INTO capture_events(id,device_id,source_event_id,observed_at,received_at,url) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING',
      ).bind(
        event.id,
        device.id,
        event.id,
        event.observedAt,
        receivedAt,
        event.video?.url ?? event.url,
      ),
    );
    if (event.source) {
      statements.push(
        env.DB.prepare(
          'INSERT INTO activity_records(id,device_id,source,product,detail,observed_at,received_at,url) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM capture_events WHERE id=? AND device_id=?) AND NOT EXISTS(SELECT 1 FROM activity_records WHERE source=? AND product=? AND detail=? AND observed_at=? AND url=?) ON CONFLICT DO NOTHING',
        ).bind(
          event.id,
          device.id,
          event.source,
          event.product!,
          event.detail!,
          event.observedAt,
          receivedAt,
          event.video?.url ?? event.url,
          event.id,
          device.id,
          event.source,
          event.product!,
          event.detail!,
          event.observedAt,
          event.video?.url ?? event.url,
        ),
      );
      if (event.mediaMetadata) {
        statements.push(
          env.DB.prepare(
            "UPDATE activity_records SET media_metadata=json_patch(COALESCE(media_metadata,'{}'),?) WHERE source=? AND product=? AND detail=? AND observed_at=? AND url=? AND EXISTS(SELECT 1 FROM capture_events WHERE id=? AND device_id=?)",
          ).bind(
            JSON.stringify(event.mediaMetadata),
            event.source,
            event.product!,
            event.detail!,
            event.observedAt,
            event.url,
            event.id,
            device.id,
          ),
        );
      }
      continue;
    }
    statements.push(
      env.DB.prepare(
        'INSERT INTO memories(id,operation_id,title,body,tags,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM capture_events WHERE id=? AND device_id=?) ON CONFLICT DO NOTHING',
      ).bind(
        event.id,
        event.id,
        event.title,
        `Vídeo observado no YouTube\n${event.video!.url}`,
        JSON.stringify(['youtube', 'captura']),
        event.observedAt,
        event.id,
        device.id,
      ),
    );
  }
  await env.DB.batch(statements);
  const acknowledged: string[] = [];
  const logStatements: D1PreparedStatement[] = [];
  const seenAccepted = new Set<string>();
  let accepted = 0;
  let duplicate = 0;
  for (const event of events) {
    const record = event.source
      ? await env.DB.prepare(
          'SELECT id FROM activity_records WHERE source=? AND product=? AND detail=? AND observed_at=? AND url=? LIMIT 1',
        )
          .bind(
            event.source,
            event.product!,
            event.detail!,
            event.observedAt,
            event.video?.url ?? event.url,
          )
          .first<{ id: string }>()
      : await env.DB.prepare('SELECT id FROM capture_events WHERE id=? AND device_id=?')
          .bind(event.id, device.id)
          .first<{ id: string }>();
    if (!record) continue;
    acknowledged.push(event.id);
    if (event.source) {
      const status =
        record.id === event.id && !alreadyStored.has(event.id) && !seenAccepted.has(event.id)
          ? 'accepted'
          : 'duplicate';
      seenAccepted.add(event.id);
      if (status === 'accepted') accepted++;
      else duplicate++;
      logStatements.push(
        env.DB.prepare(
          'INSERT INTO capture_ingest_log(id,device_id,event_id,activity_id,source,status,received_at) VALUES(?,?,?,?,?,?,?)',
        ).bind(
          crypto.randomUUID(),
          device.id,
          event.id,
          record.id,
          event.source,
          status,
          receivedAt,
        ),
      );
    }
  }
  if (logStatements.length) await env.DB.batch(logStatements);
  return Response.json(
    events.some((event) => event.source) ? { acknowledged, accepted, duplicate } : { acknowledged },
  );
}

export async function devices(request: Request, env: Env, text = '') {
  if (request.method === 'GET') {
    const result = await env.DB.prepare(
      'SELECT id,name,created_at AS createdAt,revoked_at AS revokedAt FROM capture_devices ORDER BY created_at DESC',
    ).all();
    return Response.json({ devices: result.results });
  }
  if (request.method === 'POST') {
    let input: unknown;
    try {
      input = JSON.parse(text);
    } catch {
      return Response.json({ error: 'JSON inválido' }, { status: 400 });
    }
    const parsed = z
      .object({ name: z.string().trim().min(1).max(80) })
      .strict()
      .safeParse(input);
    if (!parsed.success) return Response.json({ error: 'Nome inválido' }, { status: 400 });
    const count = await env.DB.prepare(
      'SELECT count(*) AS n FROM capture_devices WHERE revoked_at IS NULL',
    ).first<{ n: number }>();
    if ((count?.n || 0) >= 20)
      return Response.json(
        { error: 'Revogue um dispositivo antes de adicionar outro.' },
        { status: 409 },
      );
    const id = crypto.randomUUID();
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    await env.DB.prepare(
      'INSERT INTO capture_devices(id,token_hash,name,created_at) VALUES(?,?,?,?)',
    )
      .bind(id, await hash(token), parsed.data.name, new Date().toISOString())
      .run();
    return Response.json({ id, token }, { status: 201 });
  }
  return Response.json({ error: 'Método inválido' }, { status: 405 });
}
