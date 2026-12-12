import { z } from "@rodkisten/jardim-contracts";
import { hash } from "./auth";

type Period = "morning" | "evening";
const httpsUrl = z.url().refine((url) => url.startsWith("https://"));
const Entry = z
  .object({
    title: z.string().trim().min(1).max(160),
    markdown: z.string().trim().min(1).max(100000),
    tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
    music: z
      .object({
        title: z.string().trim().min(1).max(160),
        artist: z.string().trim().min(1).max(160),
        url: httpsUrl.optional(),
      })
      .strict()
      .optional(),
    image: z
      .object({
        alt: z.string().trim().min(1).max(160),
        url: httpsUrl.optional(),
        mediaId: z.uuid().optional(),
      })
      .strict()
      .refine((value) => Boolean(value.url) !== Boolean(value.mediaId))
      .optional(),
  })
  .strict();

const respond = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

function validDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T12:00:00Z");
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

// UUIDv8 is deterministic for one date/period and prevents duplicate publications.
async function memoryId(date: string, period: Period) {
  const h = await hash("jardim:daily:v1:" + date + ":" + period);
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    "8" + h.slice(13, 16),
    "a" + h.slice(17, 20),
    h.slice(20, 32),
  ].join("-");
}

function compose(entry: z.infer<typeof Entry>) {
  const parts = [entry.markdown];
  if (entry.music) {
    const name = (entry.music.title + " · " + entry.music.artist)
      .replaceAll("\\", "\\\\")
      .replaceAll("[", "\\[")
      .replaceAll("]", "\\]");
    parts.push(
      "### Música do dia\n" +
        (entry.music.url ? "[" + name + "](" + entry.music.url + ")" : name),
    );
  }
  if (entry.image) {
    const alt = entry.image.alt
      .replaceAll("\\", "\\\\")
      .replaceAll("[", "\\[")
      .replaceAll("]", "\\]");
    parts.push(
      "### Imagem do dia\n" +
        (entry.image.mediaId
          ? "[anexo:" + entry.image.mediaId + "]"
          : "![" + alt + "](" + entry.image.url + ")"),
    );
  }
  return parts.join("\n\n");
}

export async function publishAutomatedDiary(
  env: Env,
  date: string,
  period: Period,
  raw: string,
) {
  if (!validDate(date)) return respond({ error: "Data inválida" }, 400);
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return respond({ error: "JSON inválido" }, 400);
  }
  const parsed = Entry.safeParse(input);
  if (!parsed.success) return respond({ error: "Publicação inválida" }, 400);
  const entry = parsed.data;
  const id = await memoryId(date, period);
  const body = compose(entry);
  const tags = JSON.stringify([
    ...new Set([
      "diario",
      "automatizado",
      period === "morning" ? "planejamento" : "reflexao",
      ...entry.tags,
    ]),
  ]);
  const createdAt = new Date(
    date + (period === "morning" ? "T08:00:00-03:00" : "T23:30:00-03:00"),
  ).toISOString();
  try {
    const inserted = await env.DB.prepare(
      "INSERT INTO memories(id,operation_id,title,body,tags,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING",
    )
      .bind(id, id, entry.title, body, tags, createdAt)
      .run();
    const stored = await env.DB.prepare(
      "SELECT operation_id,title,body,tags,created_at,deleted_at FROM memories WHERE id=?",
    )
      .bind(id)
      .first<{
        operation_id: string;
        title: string;
        body: string;
        tags: string;
        created_at: string;
        deleted_at: string | null;
      }>();
    if (
      !stored ||
      stored.operation_id !== id ||
      stored.title !== entry.title ||
      stored.body !== body ||
      stored.tags !== tags ||
      stored.created_at !== createdAt ||
      stored.deleted_at !== null
    )
      return respond({ error: "Registro existente diferente" }, 409);
    const created = inserted.meta.changes > 0;
    return respond(
      {
        id,
        date,
        period,
        created,
        memoryUrl: "/memories/" + id,
        textUrl: "/v2/diary/automated/" + date + "/" + period + ".txt",
      },
      created ? 201 : 200,
    );
  } catch {
    return respond({ error: "Jardim Cloud indisponível" }, 503);
  }
}

export async function downloadAutomatedDiary(
  env: Env,
  date: string,
  period: Period,
) {
  if (!validDate(date)) return respond({ error: "Data inválida" }, 400);
  const id = await memoryId(date, period);
  const row = await env.DB.prepare(
    "SELECT body FROM memories WHERE id=? AND deleted_at IS NULL",
  )
    .bind(id)
    .first<{ body: string }>();
  if (!row) return respond({ error: "Registro não encontrado" }, 404);
  return new Response(row.body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="jardim-' + date + "-" + period + '.txt"',
      "Cache-Control": "private, no-store",
    },
  });
}
