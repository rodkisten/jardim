import { z } from "@rodkisten/jardim-contracts";

const Play = z.object({
  id: z.string().min(1).max(4096),
  provider: z.enum(["spotify", "netflix"]),
  kind: z.enum(["track", "episode", "audiobook", "video"]),
  timestamp: z.iso.datetime(),
  durationMs: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  title: z.string().min(1).max(2048),
  creator: z.string().max(2048).optional(),
  album: z.string().max(2048).optional(),
  uri: z.string().max(2048).optional(),
  profile: z.string().max(256).optional(),
});
const Batch = z.array(Play).min(1).max(100);

export async function ingestCulturalPlays(
  env: Env,
  body: string,
): Promise<Response> {
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = Batch.safeParse(input);
  if (!parsed.success)
    return Response.json({ error: "Invalid cultural batch" }, { status: 400 });
  await env.DB.batch(
    parsed.data.map((play) =>
      env.DB.prepare(
        "INSERT INTO cultural_plays(id,provider,observed_at,payload) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING",
      ).bind(play.id, play.provider, play.timestamp, JSON.stringify(play)),
    ),
  );
  return Response.json(
    { acknowledged: parsed.data.map((play) => play.id) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function listCulturalPlays(env: Env, url: URL): Promise<Response> {
  if (url.searchParams.get("summary") === "1") {
    const rows = await env.DB.prepare(
      "SELECT provider, COUNT(*) AS count FROM cultural_plays GROUP BY provider",
    ).all<{ provider: string; count: number }>();
    const counts = { spotify: 0, netflix: 0 };
    for (const row of rows.results) {
      if (row.provider === "spotify" || row.provider === "netflix")
        counts[row.provider] = row.count;
    }
    return Response.json(
      { ...counts, total: counts.spotify + counts.netflix },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const raw = url.searchParams.get("after") ?? "0";
  const after = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(after))
    return Response.json({ error: "Invalid cursor" }, { status: 400 });
  const track = url.searchParams.get("track");
  if (track !== null && !/^[A-Za-z0-9]{22}$/.test(track))
    return Response.json({ error: "Invalid track" }, { status: 400 });
  const rows = await (track
    ? env.DB.prepare(
        "SELECT sequence,payload FROM cultural_plays WHERE provider = 'spotify' AND json_extract(payload,'$.uri') = ? AND sequence > ? ORDER BY sequence LIMIT 101",
      ).bind("spotify:track:" + track, after)
    : env.DB.prepare(
        "SELECT sequence,payload FROM cultural_plays WHERE sequence > ? ORDER BY sequence LIMIT 101",
      ).bind(after))
    .all<{ sequence: number; payload: string }>();
  const page = rows.results.slice(0, 100);
  return Response.json(
    {
      records: page.map((row) => JSON.parse(row.payload)),
      cursor: page.at(-1)?.sequence ?? after,
      hasMore: rows.results.length > 100,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
