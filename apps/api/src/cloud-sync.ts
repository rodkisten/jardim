import {
  z,
  GardenInteractionPayload,
  validGardenInteractionKey,
} from "@rodkisten/jardim-contracts";
import { validLifeMutation } from "./life-sync-contract";
export const SyncCollection = z.enum([
  "astro_profiles",
  "oracle_prompts",
  "oracle_history",
  "music_listening",
  "music_checkpoints",
  "composer_drafts",
  "garden_interactions",
  "life_entries",
  "life_contexts",
  "life_assets",
]);
export const SyncMutation = z
  .object({
    mutationId: z.uuid().optional(),
    collection: SyncCollection,
    id: z.string().min(1).max(200),
    expectedRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    deleted: z.boolean(),
    payload: z.record(z.string(), z.unknown()).nullable(),
  })
  .refine((value) =>
    value.deleted ? value.payload === null : value.payload !== null,
  )
  .refine(
    (value) =>
      value.collection !== "garden_interactions" ||
      (validGardenInteractionKey(value.id) &&
        (value.deleted ||
          GardenInteractionPayload.safeParse(value.payload).success)),
  )
  .refine(validLifeMutation);
export const SyncPull = z.object({
  collection: SyncCollection,
  afterId: z.string().max(200).default(""),
  limit: z.number().int().min(1).max(100).default(50),
});
export type SyncEnv = Env & { NEON_DATABASE_URL?: string };
const owner = "jardim-personal";
const respond = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
type Query = { query: string; params: unknown[] };
export async function transaction(env: SyncEnv, query: Query): Promise<unknown[]> {
  const connection = env.NEON_DATABASE_URL;
  if (!connection) throw new Error("not configured");
  const url = new URL(connection);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname.endsWith(".neon.tech") ||
    decodeURIComponent(url.username) !== "jardim_sync_app"
  )
    throw new Error("invalid configuration");
  const response = await fetch("https://" + url.hostname + "/sql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": connection,
      "Neon-Raw-Text-Output": "false",
      "Neon-Array-Mode": "false",
    },
    body: JSON.stringify({
      queries: [
        {
          query: "select set_config('jardim.owner_id',$1,true)",
          params: [owner],
        },
        query,
      ],
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("database unavailable");
  const result = (await response.json()) as {
    results?: { rows?: unknown[] }[];
  };
  const rows = result.results?.[1]?.rows;
  if (!Array.isArray(rows)) throw new Error("invalid database response");
  return rows;
}
export async function cloudSyncPull(env: SyncEnv, url: URL) {
  const parsed = SyncPull.safeParse({
    collection: url.searchParams.get("collection"),
    afterId: url.searchParams.get("afterId") ?? undefined,
    limit: url.searchParams.has("limit")
      ? Number(url.searchParams.get("limit"))
      : undefined,
  });
  if (!parsed.success) return respond({ error: "Invalid pull" }, 400);
  const { collection, afterId, limit } = parsed.data;
  try {
    const rows = await transaction(env, {
      query:
        "select record_id as id, payload, revision::text, deleted, updated_at from jardim.sync_records where owner_id=$1 and collection=$2 and record_id>$3 order by record_id limit $4",
      params: [owner, collection, afterId, String(limit + 1)],
    });
    const page = rows.slice(0, limit) as { id: string }[];
    return respond({
      records: page,
      nextAfterId: rows.length > limit ? page[page.length - 1].id : null,
    });
  } catch {
    return respond({ error: "Cloud sync unavailable" }, 503);
  }
}
export async function cloudSyncPush(env: SyncEnv, body: string) {
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return respond({ error: "Invalid JSON" }, 400);
  }
  const parsed = SyncMutation.safeParse(input);
  if (!parsed.success) return respond({ error: "Invalid mutation" }, 400);
  const m = parsed.data;
  try {
    const params = [
      m.collection,
      m.id,
      String(m.expectedRevision),
      m.payload === null ? null : JSON.stringify(m.payload),
      String(m.deleted),
    ];
    const rows = await transaction(
      env,
      m.mutationId
        ? {
            query:
              "select record_id as id,payload,revision::text,deleted,updated_at from jardim.sync_write_once($1::uuid,$2,$3,$4::bigint,$5::jsonb,$6::boolean)",
            params: [m.mutationId, ...params],
          }
        : {
            query:
              "select record_id as id,payload,revision::text,deleted,updated_at from jardim.sync_write($1,$2,$3::bigint,$4::jsonb,$5::boolean)",
            params,
          },
    );
    return rows.length
      ? respond({ record: rows[0] })
      : respond({ error: "Revision conflict" }, 409);
  } catch {
    return respond({ error: "Cloud sync unavailable" }, 503);
  }
}
export async function cloudSyncStatus(env: SyncEnv) {
  let ready = false;
  try {
    await transaction(env, {
      query: "select record_id from jardim.sync_records limit 0",
      params: [],
    });
    ready = true;
  } catch {
    /* fail closed */
  }
  return respond({
    configured: !!env.NEON_DATABASE_URL,
    collections: SyncCollection.options,
    protocol: 1,
    ready,
  });
}
