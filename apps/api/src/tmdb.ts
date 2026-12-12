import { z } from "@rodkisten/jardim-contracts";
import { externalJson } from "./external";
import type { IntegrationEnv } from "./integrations";

const Item = z.object({
  id: z.number().int().positive(),
  title: z.string().optional(),
  name: z.string().optional(),
  overview: z.string().optional(),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
});
const Results = z.object({
  movie_results: z.array(Item),
  tv_results: z.array(Item),
});
const Credits = z.object({
  cast: z.array(
    z.object({ name: z.string(), character: z.string().optional() }),
  ),
});
function image(path: string | null | undefined, size: string) {
  return path && /^\/[a-zA-Z0-9_.-]+$/.test(path)
    ? "https://image.tmdb.org/t/p/" + size + path
    : undefined;
}

export async function tmdbByImdb(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  const id = url.searchParams.get("id") || "";
  if (!/^tt\d{7,12}$/.test(id))
    return Response.json({ error: "IMDb ID inválido" }, { status: 400 });
  const cached = await env.DB.prepare(
    "SELECT payload, expires_at FROM tmdb_cache WHERE imdb_id=?",
  )
    .bind(id)
    .first<{ payload: string; expires_at: number }>();
  if (cached && cached.expires_at > Date.now())
    return Response.json(JSON.parse(cached.payload));
  if (!env.TMDB_TOKEN)
    return Response.json({ error: "TMDB não configurado" }, { status: 503 });
  try {
    const headers = { Authorization: "Bearer " + env.TMDB_TOKEN };
    const base = "https://api.themoviedb.org/3/";
    const data = Results.parse(
      await externalJson(
        base + "find/" + id + "?external_source=imdb_id&language=pt-BR",
        { headers },
        fetcher,
      ),
    );
    const item = data.movie_results[0] ?? data.tv_results[0];
    const type = data.movie_results.length ? "movie" : "tv";
    const credits = item
      ? Credits.parse(
          await externalJson(
            base + type + "/" + item.id + "/credits?language=pt-BR",
            { headers },
            fetcher,
          ),
        )
      : null;
    const result = item
      ? {
          id: item.id,
          type,
          title: item.title || item.name || "",
          description: item.overview || "",
          poster: image(item.poster_path, "w342"),
          backdrop: image(item.backdrop_path, "w780"),
          cast: credits?.cast.slice(0, 8) ?? [],
        }
      : null;
    const payload = { result };
    await env.DB.prepare(
      "INSERT INTO tmdb_cache(imdb_id,payload,expires_at) VALUES(?,?,?) ON CONFLICT(imdb_id) DO UPDATE SET payload=excluded.payload,expires_at=excluded.expires_at",
    )
      .bind(id, JSON.stringify(payload), Date.now() + (item ? 7 : 1) * 86400000)
      .run();
    return Response.json(payload);
  } catch {
    if (cached) return Response.json(JSON.parse(cached.payload));
    return Response.json({ error: "TMDB indisponível" }, { status: 502 });
  }
}
