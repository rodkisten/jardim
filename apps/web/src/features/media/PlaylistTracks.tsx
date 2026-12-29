import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { useEffect, useState } from "react";
import { z } from "zod";
import { measureAsync } from "../../app/observability/performance";

const pageSchema = z.object({
  items: z.array(z.object({
    id: z.string().regex(/^[A-Za-z0-9]{22}$/).nullable(),
    name: z.string(),
    type: z.enum(["track", "episode"]).optional(),
    artists: z.array(z.object({ name: z.string() })).optional(),
    duration_ms: z.number().optional(),
  }).nullable()),
  total: z.number().int().nonnegative(),
  offset: z.number().int().nonnegative(),
  nextOffset: z.number().int().nonnegative().nullable(),
});

class PlaylistError extends Error {
  constructor(readonly status: number, readonly retryAt: number) {
    super("Playlist indisponível");
  }
}

export function PlaylistTracks({ id }: { id: string }) {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now);
  const query = useQuery({
    queryKey: ["spotify", "playlist-items", id, offset],
    queryFn: ({ signal }) => measureAsync("spotify.playlist.page", async () => {
      const response = await fetchProtocol("/v2/spotify/playlist/items?" + new URLSearchParams({ id, offset: String(offset) }), { signal });
      if (!response.ok) {
        const seconds = Number(response.headers.get("Retry-After") ?? "60");
        throw new PlaylistError(response.status, Date.now() + (Number.isFinite(seconds) && seconds > 0 ? seconds : 60) * 1000);
      }
      return pageSchema.parse(await response.json());
    }),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: 0,
    gcTime: 0,
  });
  const error = query.error instanceof PlaylistError ? query.error : null;
  const blocked = error?.status === 429 && now < error.retryAt;
  useEffect(() => {
    if (!blocked) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [blocked]);
  const data = query.data;
  return (
    <section className="space-y-3" aria-label="Faixas da playlist">
      <h2 className="text-lg font-semibold">Faixas da playlist</h2>
      {query.isPending && <p role="status" className="text-sm text-muted-foreground">Carregando faixas…</p>}
      {query.isError && <div role="status" className="space-y-2 rounded-xl border p-4 text-sm">
        <p>{error?.status === 401 ? "Reconecte o Spotify nas integrações." : error?.status === 403 || error?.status === 404 ? "O Spotify não disponibilizou os itens desta playlist. Verifique a propriedade, colaboração e permissões da conexão." : error?.status === 429 ? "Limite temporário do Spotify. Aguarde antes de tentar novamente." : "Não foi possível consultar as faixas."}</p>
        <button type="button" className="underline disabled:opacity-50" disabled={query.isFetching || blocked} onClick={() => void query.refetch()}>Tentar novamente</button>
      </div>}
      {data && !data.total && <p className="text-sm text-muted-foreground">Playlist vazia.</p>}
      {data && data.items.length > 0 && <div className="divide-y rounded-2xl border bg-card">
        {data.items.map((item, index) => (
          <div key={data.offset + index} className="flex min-w-0 items-center gap-3 p-3">
            <span className="w-8 shrink-0 text-xs tabular-nums text-muted-foreground">{data.offset + index + 1}</span>
            <div className="min-w-0 flex-1">
              {item?.id && item.type !== "episode" ? <Link to="/media/track/$id" params={{ id: item.id }} className="block truncate text-sm font-medium hover:underline">{item.name}</Link> : item?.id && item.type === "episode" ? <Link to="/media/$kind/$id" params={{ kind: "episode", id: item.id }} className="block truncate text-sm font-medium hover:underline">{item.name}</Link> : <p className="truncate text-sm">{item?.name ?? "Item indisponível"}</p>}
              {item?.artists?.length ? <p className="truncate text-xs text-muted-foreground">{item.artists.map((artist) => artist.name).join(", ")}</p> : null}
            </div>
          </div>
        ))}
      </div>}
      {data && data.total > 0 && <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Paginação da playlist">
        <button type="button" className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={offset === 0 || query.isFetching} onClick={() => setOffset(Math.max(0, offset - 20))}>Anterior</button>
        <span>{data.offset + data.items.length} / {data.total}</span>
        <button type="button" className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={data.nextOffset === null || query.isFetching} onClick={() => { if (data.nextOffset !== null) setOffset(data.nextOffset); }}>Próxima</button>
      </nav>}
      <a href={"https://open.spotify.com/playlist/" + id} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground underline">Fonte: Spotify</a>
    </section>
  );
}
