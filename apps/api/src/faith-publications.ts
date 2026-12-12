import { resolveNoteTitle, z } from "@rodkisten/jardim-contracts";
import { hash } from "./auth";

const Publication = z
  .object({
    section: z.enum(["fides-et-ratio", "sacra-scriptura", "bibliotheca"]),
    key: z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/),
    title: z.string().trim().max(160).default(""),
    markdown: z.string().trim().min(1).max(100000),
    tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  })
  .strict();

async function faithId(section: string, key: string) {
  const digest = await hash("jardim:faith:v1:" + section + ":" + key);
  return [
    digest.slice(0, 8),
    digest.slice(8, 12),
    "8" + digest.slice(13, 16),
    "a" + digest.slice(17, 20),
    digest.slice(20, 32),
  ].join("-");
}

export async function readFaith(env: Env, section: string, key: string) {
  const id = await faithId(section, key);
  const row = await env.DB.prepare(
    "SELECT title,body,tags,created_at FROM memories WHERE id=? AND operation_id=? AND deleted_at IS NULL",
  )
    .bind(id, id)
    .first<{ title: string; body: string; tags: string; created_at: string }>();
  if (!row)
    return Response.json(
      { error: "Publicação não encontrada" },
      { status: 404 },
    );
  return Response.json({
    id,
    section,
    key,
    title: row.title,
    markdown: row.body,
    tags: JSON.parse(row.tags),
    createdAt: row.created_at,
  });
}

export async function publishFaith(env: Env, raw: string) {
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = Publication.safeParse(input);
  if (!parsed.success)
    return Response.json({ error: "Publicação inválida" }, { status: 400 });
  const entry = {
    ...parsed.data,
    title: resolveNoteTitle(parsed.data.title, parsed.data.markdown),
  };
  const id = await faithId(entry.section, entry.key);
  const tags = JSON.stringify(
    [...new Set(["fé", entry.section, "automatizado", ...entry.tags])].sort(),
  );
  try {
    const inserted = await env.DB.prepare(
      "INSERT INTO memories(id,operation_id,title,body,tags,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING",
    )
      .bind(id, id, entry.title, entry.markdown, tags, new Date().toISOString())
      .run();
    const stored = await env.DB.prepare(
      "SELECT operation_id,title,body,tags,deleted_at FROM memories WHERE id=?",
    )
      .bind(id)
      .first<{
        operation_id: string;
        title: string;
        body: string;
        tags: string;
        deleted_at: string | null;
      }>();
    if (
      !stored ||
      stored.operation_id !== id ||
      stored.title !== entry.title ||
      stored.body !== entry.markdown ||
      stored.tags !== tags ||
      stored.deleted_at !== null
    )
      return Response.json(
        { error: "Publicação existente diferente" },
        { status: 409 },
      );
    const created = inserted.meta.changes > 0;
    return Response.json(
      { id, section: entry.section, key: entry.key, created },
      { status: created ? 201 : 200 },
    );
  } catch {
    return Response.json(
      { error: "Jardim Cloud indisponível" },
      { status: 503 },
    );
  }
}
