import { enqueueMedia } from "./media-enrichment";
import { z } from "@rodkisten/jardim-contracts";
import { hash } from "./auth";
import { youtubeVideo } from "@rodkisten/jardim-capture";

const MAX_BATCH_EVENTS = 500;
const MAX_TITLE_LEN = 500;
const MAX_URL_LEN = 2048;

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
    title: z.string().trim().min(1).max(MAX_TITLE_LEN),
    observedAt: z.iso.datetime(),
    url: z.string().trim().min(1).max(MAX_URL_LEN),
    source: z
      .enum(["google_my_activity", "youtube_history", "imdb", "netflix"])
      .optional(),
    product: z.string().trim().min(1).max(120).optional(),
    detail: z.string().trim().min(1).max(1000).optional(),
    isPotentiallyTruncated: z.boolean().optional(),
    mediaMetadata: MediaMetadata.optional(),
  })
  .strict();

const Batch = z
  .object({ events: z.array(Event).min(1).max(MAX_BATCH_EVENTS) })
  .strict();

type RichIssue = {
  index: number | null;
  id: string | null;
  title: string | null;
  field: string;
  code: string;
  reason: string;
  received?: unknown;
};

function sanitizePreview(value: unknown): unknown {
  if (typeof value === "string") {
    return value.length > 140
      ? value.slice(0, 140) + `… (${value.length} chars)`
      : value;
  }
  if (Array.isArray(value)) return `Array(${value.length})`;
  if (value && typeof value === "object") return Object.keys(value);
  return value;
}

function getNestedValue(root: unknown, path: PropertyKey[]): unknown {
  let cursor: unknown = root;
  for (const segment of path) {
    if (cursor === null || cursor === undefined || typeof cursor !== "object")
      return undefined;
    cursor = (cursor as Record<PropertyKey, unknown>)[segment];
  }
  return cursor;
}

function formatZodBatchErrors(input: unknown, error: z.ZodError): RichIssue[] {
  const rawEvents =
    input &&
    typeof input === "object" &&
    Array.isArray((input as { events?: unknown }).events)
      ? ((input as { events: unknown[] }).events as Array<
          Record<string, unknown>
        >)
      : [];

  return error.issues.slice(0, 20).map((issue) => {
    const path = issue.path;
    const isEventPath = path[0] === "events" && typeof path[1] === "number";
    const index = isEventPath ? (path[1] as number) : null;
    const eventObj = index !== null ? rawEvents[index] : undefined;
    const fieldPath = isEventPath
      ? path.slice(2).join(".") || "event"
      : path.join(".") || "body";

    return {
      index,
      id: typeof eventObj?.id === "string" ? eventObj.id : null,
      title:
        typeof eventObj?.title === "string"
          ? eventObj.title.slice(0, 80)
          : typeof eventObj?.detail === "string"
            ? eventObj.detail.slice(0, 80)
            : null,
      field: fieldPath,
      code: issue.code,
      reason: issue.message,
      received: sanitizePreview(getNestedValue(input, path)),
    };
  });
}

function validateDomainRules(
  event: z.infer<typeof Event> & { video: ReturnType<typeof youtubeVideo> },
  index: number,
): RichIssue | null {
  const base = {
    index,
    id: event.id,
    title: event.title.slice(0, 80),
  };

  if (event.mediaMetadata && event.source !== "imdb") {
    return {
      ...base,
      field: "mediaMetadata",
      code: "UNEXPECTED_MEDIA_METADATA",
      reason: 'mediaMetadata só é permitido quando source === "imdb".',
      received: event.source ?? null,
    };
  }

  if (Date.parse(event.observedAt) > Date.now() + 300000) {
    return {
      ...base,
      field: "observedAt",
      code: "FUTURE_TIMESTAMP",
      reason: "Data observedAt está mais de 5 minutos no futuro.",
      received: event.observedAt,
    };
  }

  if (event.source === "imdb") {
    if (event.product !== "IMDb") {
      return {
        ...base,
        field: "product",
        code: "INVALID_IMDB_PRODUCT",
        reason: 'Para source "imdb", product deve ser exatamente "IMDb".',
        received: event.product ?? null,
      };
    }
    if (!event.detail) {
      return {
        ...base,
        field: "detail",
        code: "MISSING_DETAIL",
        reason: "Campo detail é obrigatório para eventos IMDb.",
      };
    }
    if (!/^https:\/\/www\.imdb\.com\/title\/tt\d+\/$/.test(event.url)) {
      return {
        ...base,
        field: "url",
        code: "INVALID_IMDB_URL",
        reason:
          "URL IMDb deve seguir o formato https://www.imdb.com/title/tt1234567/.",
        received: event.url,
      };
    }
    return null;
  }

  if (event.source === "netflix") {
    if (event.product !== "Netflix") {
      return {
        ...base,
        field: "product",
        code: "INVALID_NETFLIX_PRODUCT",
        reason: 'Para source "netflix", product deve ser exatamente "Netflix".',
        received: event.product ?? null,
      };
    }
    if (!event.detail) {
      return {
        ...base,
        field: "detail",
        code: "MISSING_DETAIL",
        reason: "Campo detail é obrigatório para eventos Netflix.",
      };
    }
    if (
      !/^https:\/\/www\.netflix\.com\/(viewingactivity|watch\/\d+)$/.test(
        event.url,
      )
    ) {
      return {
        ...base,
        field: "url",
        code: "INVALID_NETFLIX_URL",
        reason: "URL Netflix deve ser /viewingactivity ou /watch/<id>.",
        received: event.url,
      };
    }
    return null;
  }

  if (event.source === "youtube_history") {
    if (!event.product || !event.detail) {
      return {
        ...base,
        field: !event.product ? "product" : "detail",
        code: "MISSING_YOUTUBE_FIELDS",
        reason: "Eventos youtube_history exigem product e detail preenchidos.",
      };
    }
    if (
      event.url !== "https://myactivity.google.com/myactivity" &&
      !event.video
    ) {
      return {
        ...base,
        field: "url",
        code: "INVALID_YOUTUBE_URL",
        reason: "URL não reconhecida como vídeo válido do YouTube.",
        received: event.url,
      };
    }
    return null;
  }

  if (!event.source) {
    if (!event.video) {
      return {
        ...base,
        field: "url",
        code: "MISSING_SOURCE_OR_VIDEO",
        reason:
          'Eventos sem "source" explícito precisam ter uma URL de vídeo do YouTube válida.',
        received: event.url,
      };
    }
    if (event.product || event.detail) {
      return {
        ...base,
        field: event.product ? "product" : "detail",
        code: "UNEXPECTED_FIELDS_WITHOUT_SOURCE",
        reason:
          'Eventos legados sem "source" não devem enviar "product" nem "detail".',
      };
    }
    return null;
  }

  // source === 'google_my_activity'
  if (!event.product || !event.detail) {
    return {
      ...base,
      field: !event.product ? "product" : "detail",
      code: "MISSING_ACTIVITY_FIELDS",
      reason: "Eventos google_my_activity exigem product e detail preenchidos.",
    };
  }

  try {
    const parsedUrl = new URL(event.url);
    if (parsedUrl.protocol !== "https:") {
      return {
        ...base,
        field: "url",
        code: "INSECURE_URL_PROTOCOL",
        reason: "Apenas URLs HTTPS são aceitas.",
        received: event.url,
      };
    }
    // Only recognized YouTube videos may carry query parameters; storage uses their canonical URL.
    const hasPrivateQuery = !event.video && parsedUrl.search;
    if (
      parsedUrl.username ||
      parsedUrl.password ||
      parsedUrl.hash ||
      hasPrivateQuery
    ) {
      return {
        ...base,
        field: "url",
        code: "UNSAFE_URL_PARTS",
        reason:
          "URL não pode conter credenciais, fragmento (#hash) ou parâmetros privados.",
        received: sanitizePreview(event.url),
      };
    }
  } catch {
    return {
      ...base,
      field: "url",
      code: "MALFORMED_URL",
      reason: "URL malformada.",
      received: sanitizePreview(event.url),
    };
  }

  return null;
}

/** Device credentials authorize append-only capture, never reading the private diary. */
export async function ingest(request: Request, env: Env, text: string) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) {
    return Response.json(
      {
        code: "MISSING_OR_MALFORMED_TOKEN",
        error:
          "Dispositivo não autorizado: cabeçalho Authorization Bearer inválido.",
      },
      { status: 401 },
    );
  }

  const device = await env.DB.prepare(
    "SELECT id FROM capture_devices WHERE token_hash=? AND revoked_at IS NULL",
  )
    .bind(await hash(token))
    .first<{ id: string }>();
  if (!device) {
    return Response.json(
      {
        code: "DEVICE_NOT_FOUND_OR_REVOKED",
        error: "Dispositivo revogado ou token inexistente.",
      },
      { status: 401 },
    );
  }

  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch (err) {
    return Response.json(
      {
        code: "INVALID_JSON",
        error: "JSON inválido no corpo da requisição.",
        detail: err instanceof Error ? err.message : "Parse error",
      },
      { status: 400 },
    );
  }

  const parsed = Batch.safeParse(input);
  if (!parsed.success) {
    const issues = formatZodBatchErrors(input, parsed.error);
    const first = issues[0];
    const summary = first
      ? `Eventos inválidos (${issues.length} erro(s)): ${first.index !== null ? `evento #${first.index} ` : ""}[${first.field}] ${first.reason}`
      : "Eventos inválidos no schema do lote.";
    return Response.json(
      {
        code: "SCHEMA_VALIDATION_FAILED",
        error: summary,
        issueCount: parsed.error.issues.length,
        issues,
        limits: {
          maxBatchEvents: MAX_BATCH_EVENTS,
          maxTitleLength: MAX_TITLE_LEN,
          maxUrlLength: MAX_URL_LEN,
        },
      },
      { status: 400 },
    );
  }

  const events = parsed.data.events.map((event) => ({
    ...event,
    video:
      event.source === "google_my_activity" &&
      event.product?.toLowerCase() !== "youtube"
        ? null
        : youtubeVideo(event.url),
  }));

  const domainIssues: RichIssue[] = [];
  events.forEach((event, index) => {
    const issue = validateDomainRules(event, index);
    if (issue && domainIssues.length < 20) {
      domainIssues.push(issue);
    }
  });

  if (domainIssues.length > 0) {
    const first = domainIssues[0];
    return Response.json(
      {
        code: "DOMAIN_VALIDATION_FAILED",
        error: `Origem ou atividade inválida (${domainIssues.length} erro(s)): evento #${first.index} [${first.field}] ${first.reason}`,
        issueCount: domainIssues.length,
        issues: domainIssues,
      },
      { status: 400 },
    );
  }

  const alreadyStored = new Set<string>();
  for (const event of events) {
    if (
      event.source &&
      (await env.DB.prepare("SELECT id FROM activity_records WHERE id=?")
        .bind(event.id)
        .first())
    )
      alreadyStored.add(event.id);
  }

  const statements: D1PreparedStatement[] = [];
  const receivedAt = new Date().toISOString();
  for (const event of events) {
    // A stable event UUID is also the memory/operation ID. Atomic inserts make lost receipts safe to retry.
    statements.push(
      env.DB.prepare(
        "INSERT INTO capture_events(id,device_id,source_event_id,observed_at,received_at,url) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING",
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
          "INSERT INTO activity_records(id,device_id,source,product,detail,observed_at,received_at,url) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM capture_events WHERE id=? AND device_id=?) AND NOT EXISTS(SELECT 1 FROM activity_records WHERE source=? AND product=? AND detail=? AND observed_at=? AND url=?) ON CONFLICT DO NOTHING",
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
        "INSERT INTO memories(id,operation_id,title,body,tags,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM capture_events WHERE id=? AND device_id=?) ON CONFLICT DO NOTHING",
      ).bind(
        event.id,
        event.id,
        event.title,
        `Vídeo observado no YouTube\n${event.video!.url}`,
        JSON.stringify(["youtube", "captura"]),
        event.observedAt,
        event.id,
        device.id,
      ),
    );
  }

  await env.DB.batch(statements);
  try {
    const urls = new Set(
      events
        .filter(
          (event) =>
            event.source === "google_my_activity" ||
            event.source === "youtube_history",
        )
        .map((event) => event.video?.url ?? event.url),
    );
    const jobs = [...urls].flatMap((url) => {
      const job = enqueueMedia(env, url);
      return job ? [job] : [];
    });
    if (jobs.length) await env.DB.batch(jobs);
  } catch {
    console.warn("media.enqueue_capture_failed");
  }

  const acknowledged: string[] = [];
  const logStatements: D1PreparedStatement[] = [];
  const seenAccepted = new Set<string>();
  let accepted = 0;
  let duplicate = 0;

  for (const event of events) {
    const record = event.source
      ? await env.DB.prepare(
          "SELECT id FROM activity_records WHERE source=? AND product=? AND detail=? AND observed_at=? AND url=? LIMIT 1",
        )
          .bind(
            event.source,
            event.product!,
            event.detail!,
            event.observedAt,
            event.video?.url ?? event.url,
          )
          .first<{ id: string }>()
      : await env.DB.prepare(
          "SELECT id FROM capture_events WHERE id=? AND device_id=?",
        )
          .bind(event.id, device.id)
          .first<{ id: string }>();
    if (!record) continue;
    acknowledged.push(event.id);
    if (event.source) {
      const status =
        record.id === event.id &&
        !alreadyStored.has(event.id) &&
        !seenAccepted.has(event.id)
          ? "accepted"
          : "duplicate";
      seenAccepted.add(event.id);
      if (status === "accepted") accepted++;
      else duplicate++;
      logStatements.push(
        env.DB.prepare(
          "INSERT INTO capture_ingest_log(id,device_id,event_id,activity_id,source,status,received_at) VALUES(?,?,?,?,?,?,?)",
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
    events.some((event) => event.source)
      ? { acknowledged, accepted, duplicate }
      : { acknowledged },
  );
}

export async function devices(request: Request, env: Env, text = "") {
  if (request.method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id,name,created_at AS createdAt,revoked_at AS revokedAt FROM capture_devices ORDER BY created_at DESC",
    ).all();
    return Response.json({ devices: result.results });
  }
  if (request.method === "POST") {
    let input: unknown;
    try {
      input = JSON.parse(text);
    } catch (err) {
      return Response.json(
        {
          code: "INVALID_JSON",
          error: "JSON inválido ao criar dispositivo.",
          detail: err instanceof Error ? err.message : "Parse error",
        },
        { status: 400 },
      );
    }
    const parsed = z
      .object({ name: z.string().trim().min(1).max(80) })
      .strict()
      .safeParse(input);
    if (!parsed.success) {
      return Response.json(
        {
          code: "INVALID_DEVICE_NAME",
          error: "Nome do dispositivo inválido (1 a 80 caracteres).",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }
    const count = await env.DB.prepare(
      "SELECT count(*) AS n FROM capture_devices WHERE revoked_at IS NULL",
    ).first<{ n: number }>();
    if ((count?.n || 0) >= 20) {
      return Response.json(
        {
          code: "MAX_DEVICES_REACHED",
          error:
            "Limite de 20 dispositivos ativos atingido. Revogue um dispositivo antes de adicionar outro.",
          activeDevices: count?.n || 0,
        },
        { status: 409 },
      );
    }
    const id = crypto.randomUUID();
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    await env.DB.prepare(
      "INSERT INTO capture_devices(id,token_hash,name,created_at) VALUES(?,?,?,?)",
    )
      .bind(id, await hash(token), parsed.data.name, new Date().toISOString())
      .run();
    return Response.json({ id, token }, { status: 201 });
  }
  return Response.json(
    {
      code: "METHOD_NOT_ALLOWED",
      error: "Método inválido",
      allowed: ["GET", "POST"],
    },
    { status: 405 },
  );
}
