import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { spotifyJson, SpotifyRequestError } from "../../utils/spotify-request";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { measureSpotify, spotifyCount, startSpotifyNavigation } from "../../utils/spotify-performance";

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

type Page = z.infer<typeof pageSchema>;
const pageTtl = 30_000;
const pageLimit = 3;

export function PlaylistTracks({ id }: { id: string }) {
  const [offsets, setOffsets] = useState([0]);
  const offset = offsets.at(-1) ?? 0;
  const [now, setNow] = useState(Date.now);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const pages = useRef(new Map<string, { data: Page; at: number }>());
  const key = id + ":" + offset;
  const cached = pages.current.get(key);
  const fresh = cached && Date.now() - cached.at < pageTtl ? cached : undefined;
  const hasFreshPage = (target: number) => {
    const entry = pages.current.get(id + ":" + target);
    return !!entry && Date.now() - entry.at < pageTtl;
  };
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  const query = useQuery({
    queryKey: ["spotify", "playlist-items", id, offset],
    queryFn: ({ signal }) => measureSpotify("playlist.page", async () => {
      spotifyCount("playlist.miss");
      const data = pageSchema.parse(await spotifyJson(
        "/v2/spotify/playlist/items?" + new URLSearchParams({ id, offset: String(offset) }),
        signal,
        10,
      ));
      if (data.offset !== offset || (data.nextOffset !== null && data.nextOffset <= offset))
        throw Error("Cursor inválido");
      signal.throwIfAborted();
      pages.current.delete(key);
      pages.current.set(key, { data, at: Date.now() });
      if (pages.current.size > pageLimit) pages.current.delete(pages.current.keys().next().value!);
      return data;
    }),
    initialData: fresh?.data,
    initialDataUpdatedAt: fresh?.at,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: (query) => {
      const error = query.state.error;
      return !(error instanceof SpotifyRequestError) || error.status === 0 || (error.status >= 500 && Date.now() >= error.retryAt);
    },
    staleTime: pageTtl,
    gcTime: 0,
  });
  const error = query.error instanceof SpotifyRequestError ? query.error : null;
  const blocked = !!error && (error.status === 429 || error.status === 503) && now < error.retryAt;
  useEffect(() => {
    if (fresh) spotifyCount("playlist.hit");
  }, [key]);
  useEffect(() => {
    if (!blocked) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [blocked]);
  const accessDenied = error?.status === 401 || error?.status === 403 || error?.status === 404;
  useEffect(() => {
    if (accessDenied) pages.current.clear();
  }, [accessDenied]);
  const data = accessDenied ? undefined : query.data;
  return (
    <section className="space-y-3" aria-label="Faixas da playlist">
      <h2 className="text-lg font-semibold">Faixas da playlist</h2>
      {!online && <p role="status" className="text-sm text-muted-foreground">{data ? "Sem conexão · exibindo página recente." : "Sem conexão · as faixas serão consultadas ao reconectar."}</p>}
      {online && query.isPending && <p role="status" className="text-sm text-muted-foreground">Carregando faixas…</p>}
      {query.isError && <div role="status" className="space-y-2 rounded-xl border p-4 text-sm">
        <p>{error?.status === 401 ? "Reconecte o Spotify nas integrações." : error?.status === 403 || error?.status === 404 ? "O Spotify não disponibilizou os itens desta playlist. Verifique a propriedade, colaboração e permissões da conexão." : error?.status === 429 || error?.status === 503 ? "Spotify temporariamente indisponível. Aguarde antes de tentar novamente." : "Não foi possível consultar as faixas."}</p>
        <button type="button" className="underline disabled:opacity-50" disabled={!online || query.isFetching || blocked} onClick={() => void query.refetch()}>Tentar novamente</button>
      </div>}
      {data && !data.total && <p className="text-sm text-muted-foreground">Playlist vazia.</p>}
      {data && data.items.length > 0 && <div className="divide-y rounded-2xl border bg-card">
        {data.items.map((item, index) => (
          <div key={data.offset + index} className="flex min-w-0 items-center gap-3 p-3">
            <span className="w-8 shrink-0 text-xs tabular-nums text-muted-foreground">{data.offset + index + 1}</span>
            <div className="min-w-0 flex-1">
              {item?.id && item.type !== "episode" ? <Link to="/media/track/$id" params={{ id: item.id }} onClick={() => startSpotifyNavigation("/media/track/" + item.id)} className="block truncate text-sm font-medium hover:underline">{item.name}</Link> : item?.id && item.type === "episode" ? <Link to="/media/$kind/$id" params={{ kind: "episode", id: item.id }} onClick={() => startSpotifyNavigation("/media/episode/" + item.id)} className="block truncate text-sm font-medium hover:underline">{item.name}</Link> : <p className="truncate text-sm">{item?.name ?? "Item indisponível"}</p>}
              {item?.artists?.length ? <p className="truncate text-xs text-muted-foreground">{item.artists.map((artist) => artist.name).join(", ")}</p> : null}
            </div>
          </div>
        ))}
      </div>}
      {(offset > 0 || (data && data.total > 0)) && <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Paginação da playlist">
        <button type="button" className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={offset === 0 || query.isFetching || (!online && !hasFreshPage(offsets.at(-2) ?? 0))} onClick={() => setOffsets((previous) => previous.slice(0, -1))}>Anterior</button>
        <span>{data ? (data.offset + data.items.length) + " / " + data.total : "Página " + offsets.length}</span>
        <button type="button" className="rounded-md border px-3 py-2 disabled:opacity-50" disabled={data?.nextOffset == null || query.isFetching || blocked || (!online && !hasFreshPage(data.nextOffset))} onClick={() => { const next = data?.nextOffset; if (next != null) setOffsets((previous) => [...previous, next]); }}>Próxima</button>
      </nav>}
      <a href={"https://open.spotify.com/playlist/" + id} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground underline">Fonte: Spotify</a>
    </section>
  );
}
