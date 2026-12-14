import { z } from "@rodkisten/jardim-contracts";
const schema = z.object({
  id: z.uuid(), mediaId: z.uuid(), rawId: z.uuid().optional(),
  title: z.string().trim().min(1).max(160), name: z.string().max(250),
  createdAt: z.number().int().positive(),
  location: z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),accuracy:z.number().nonnegative()}).optional(),
  diagnostics: z.record(z.string(), z.unknown()).optional(),
});
export async function studioCatalog(env: Env, request: Request, body?: string) {
  const headers = {"Cache-Control":"private, no-store"};
  if (request.method === "GET") {
    const rows = await env.DB.prepare("SELECT payload FROM studio_recordings ORDER BY created_at DESC LIMIT 500").all<{payload:string}>();
    return Response.json({items:rows.results.map(row => JSON.parse(row.payload))},{headers});
  }
  if (request.method !== "PUT" || body === undefined) return new Response(null,{status:405});
  let input: unknown;
  try { input = JSON.parse(body); } catch { return new Response(null,{status:400}); }
  const result = schema.safeParse(input);
  if (!result.success) return Response.json({error:"Invalid recording metadata"},{status:400});
  const item = result.data;
  for (const id of [item.mediaId,item.rawId]) {
    if (!id) continue;
    const object = await env.MEDIA.head(id);
    if (!object?.httpMetadata?.contentType?.startsWith("audio/")) return Response.json({error:"Audio unavailable"},{status:409});
  }
  await env.DB.prepare("INSERT INTO studio_recordings(id,created_at,payload) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING").bind(item.id,item.createdAt,JSON.stringify(item)).run();
  return Response.json({ok:true,id:item.id},{headers});
}
