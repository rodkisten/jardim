import {
  MutationReceipt,
  Snapshot,
  resolveNoteTitle,
  z,
} from "@rodkisten/jardim-contracts";
import { hash } from "./auth";
import { mutate } from "./revisions";

const Entry = z
  .object({
    operationId: z.uuid(),
    createdAt: z.iso.datetime(),
    baseRevision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    title: z.string().trim().max(160).default(""),
    markdown: z.string().trim().min(1).max(100000),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  })
  .strict();

async function publicationId(key: string) {
  const h = await hash("jardim:publication:v1:" + key);
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    "8" + h.slice(13, 16),
    "a" + h.slice(17, 20),
    h.slice(20, 32),
  ].join("-");
}

export async function readPublication(env: Env, key: string) {
  const id = await publicationId(key);
  const row = await env.DB.prepare(
    "SELECT r.snapshot FROM memory_revisions r JOIN memories m ON m.id=r.memory_id AND m.revision=r.revision WHERE m.id=? AND m.deleted_at IS NULL",
  )
    .bind(id)
    .first<{ snapshot: string }>();
  if (!row)
    return Response.json(
      { error: "Publicação não encontrada" },
      { status: 404 },
    );
  return Response.json({ key, ...Snapshot.parse(JSON.parse(row.snapshot)) });
}

export async function publishEntry(env: Env, key: string, raw: string) {
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return Response.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = Entry.safeParse(input);
  if (!parsed.success)
    return Response.json({ error: "Publicação inválida" }, { status: 400 });
  const entry = parsed.data;
  const id = await publicationId(key);
  const current = await env.DB.prepare(
    "SELECT deleted_at FROM memories WHERE id=?",
  )
    .bind(id)
    .first<{ deleted_at: string | null }>();
  if (current?.deleted_at)
    return Response.json({ error: "Publicação excluída" }, { status: 409 });
  const response = await mutate(
    env,
    JSON.stringify({
      operationId: entry.operationId,
      memoryId: id,
      baseRevision: entry.baseRevision,
      kind: entry.baseRevision === 0 ? "create" : "edit",
      memory: {
        id,
        title: resolveNoteTitle(entry.title, entry.markdown),
        body: entry.markdown,
        tags: entry.tags,
        createdAt: entry.createdAt,
      },
    }),
    true,
  );
  if (!response.ok) return response;
  const receipt = MutationReceipt.parse(await response.json());
  return Response.json(
    { key, ...receipt },
    { status: receipt.status === "conflict" ? 409 : 200 },
  );
}
