import { z } from "@rodkisten/jardim-contracts";
import { transaction, type SyncEnv } from "./cloud-sync";

const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
const timestamp = z.iso.datetime({ offset: true });
const geo = z.object({
  kind: z.enum(["point", "visit", "movement"]),
  provenance: z.enum(["observed", "provider_inferred", "interpolated", "corroborated", "unknown"]),
  lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180),
  at: timestamp, end: timestamp.optional(), offset: z.string().max(40).optional(),
  accuracy: z.number().nonnegative().optional(), altitude: z.number().optional(),
  speed: z.number().nonnegative().optional(), activity: z.string().max(100).optional(),
  originalId: z.string().max(256).optional(),
}).refine(v => !v.end || Date.parse(v.end) >= Date.parse(v.at));
export const batch = z.object({
  fingerprint, start: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  items: z.array(geo.nullable()).max(250), complete: z.boolean(),
}).refine(v => v.complete || v.items.length > 0);
const respond = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function lifeIngestPush(env: SyncEnv, body: string) {
  let input: unknown;
  try { input = JSON.parse(body); } catch { return respond({ error: "JSON inválido" }, 400); }
  const parsed = batch.safeParse(input);
  if (!parsed.success) return respond({ error: "Lote inválido" }, 400);
  const v = parsed.data;
  try {
    const rows = await transaction(env, {
      query: "select jardim.life_ingest_batch($1,$2::bigint,$3::jsonb,$4::boolean) as checkpoint",
      params: [v.fingerprint, String(v.start), JSON.stringify(v.items), String(v.complete)],
    }) as { checkpoint: unknown }[];
    return rows[0]?.checkpoint ? respond(rows[0].checkpoint) : respond({ error: "Checkpoint em conflito; consulte e retome" }, 409);
  } catch { return respond({ error: "Persistência geográfica indisponível" }, 503); }
}

export async function lifeIngestRead(env: SyncEnv, url: URL) {
  const key = url.searchParams.get("fingerprint");
  const after = url.searchParams.get("after") ?? "";
  if ((key !== null && !fingerprint.safeParse(key).success) || (after && !fingerprint.safeParse(after).success)) return respond({ error: "Consulta inválida" }, 400);
  try {
    const rows = await transaction(env, {
      query: "select s.fingerprint,s.cursor::float8 as cursor,s.valid::float8 as valid,s.duplicates::float8 as duplicates,s.invalid::float8 as invalid,s.complete,counts.visits,counts.movements,counts.first_at,counts.last_at from jardim.life_ingest_sources s cross join lateral (select count(*) filter(where o.payload->>'kind'='visit')::int as visits,count(*) filter(where o.payload->>'kind'='movement')::int as movements,min(o.occurred_at)::text as first_at,max(coalesce(o.ended_at,o.occurred_at))::text as last_at from jardim.life_geo_evidence e join jardim.life_geo_observations o on o.owner_id=e.owner_id and o.id=e.observation_id where e.owner_id=s.owner_id and e.fingerprint=s.fingerprint) counts where ($1::text is null or s.fingerprint=$1) order by s.updated_at desc limit 100",
      params: [key],
    });
    const records = await transaction(env, {
      query: "select o.id,o.payload from jardim.life_geo_observations o where o.id>$1 and ($2::text is null or exists(select 1 from jardim.life_geo_evidence e where e.observation_id=o.id and e.fingerprint=$2)) order by o.id limit 51",
      params: [after, key],
    }) as { id: string; payload: unknown }[];
    const page = records.slice(0, 50);
    return respond({ sources: rows, records: page, next: records.length > 50 ? page[49]?.id : null });
  } catch { return respond({ error: "Geografia indisponível" }, 503); }
}

export async function lifeIngestDelete(env: SyncEnv, url: URL) {
  const parsed = z.object({fingerprint, cursor:z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER)}).safeParse({fingerprint:url.searchParams.get("fingerprint"),cursor:url.searchParams.get("cursor") ?? undefined});
  if (!parsed.success) return respond({error:"Exclusão inválida"},400);
  try {
    const rows = await transaction(env,{query:"select jardim.life_ingest_delete($1,$2::bigint) as removed",params:[parsed.data.fingerprint,String(parsed.data.cursor)]}) as {removed:boolean}[];
    return rows[0]?.removed ? respond({removed:true}) : respond({error:"Checkpoint alterado; consulte novamente"},409);
  } catch { return respond({error:"Exclusão indisponível"},503); }
}
