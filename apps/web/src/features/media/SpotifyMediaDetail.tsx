import { MusicVideos } from "./MusicVideos";
import { useQuery } from "@tanstack/react-query";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { z } from "zod";
import { Link, useLoaderData } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowUpRight, Music2 } from "lucide-react";
import { fetchSpotifyAlbum, fetchSpotifyArtist, type loadSpotifyMedia, type SpotifyAlbum, type SpotifyArtist } from "./spotify-media-data";
import { useSpotifyPreview } from "./use-spotify-preview";
import { PlaylistTracks } from "./PlaylistTracks";

const labels: Record<string, string> = {
  album: "Álbum",
  playlist: "Playlist",
  episode: "Episódio",
  show: "Podcast",
  artist: "Artista",
};

function duration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function AlbumTracks({ album }: { album: SpotifyAlbum }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Faixas</h2>
      <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {album.tracks.map((track, index) => (
          <Link
            key={track.disc_number + ":" + track.track_number}
            to="/media/track/$id"
            params={{ id: track.id }}
            className="flex min-w-0 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline focus-visible:outline-primary"
          >
            <span className="w-7 shrink-0 text-xs tabular-nums text-muted-foreground">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-medium">{track.name}</span>
              <span className="block text-xs text-muted-foreground">
                {track.artists.map((artist) => artist.name).join(", ")}
              </span>
            </span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {duration(track.duration_ms)}
            </span>
          </Link>
        ))}
      </div>
      {!album.complete && <p className="text-sm text-muted-foreground">Lista parcial de faixas.</p>}
      <p className="text-xs text-muted-foreground">Fonte: Spotify</p>
    </section>
  );
}

function ArtistDiscography({ artist }: { artist: SpotifyArtist }) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Discografia</h2>
      {artist.genres?.length ? (
        <div className="flex flex-wrap gap-2">
          {artist.genres.map((genre) => (
            <span key={genre} className="rounded-full border border-border px-3 py-1 text-xs">{genre}</span>
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {artist.releases.map((release) => (
          <Link key={release.id} to="/media/$kind/$id" params={{ kind: "album", id: release.id }} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card p-3 hover:bg-muted">
            <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-muted">
              {release.images[0] ? <img loading="lazy" src={release.images[0].url} alt="" className="size-full object-cover" /> : <Music2 />}
            </div>
            <h3 className="mt-2 break-words text-sm font-medium">{release.name}</h3>
            <p className="text-xs text-muted-foreground">{release.release_date.slice(0, 4)} · {release.total_tracks} faixas</p>
          </Link>
        ))}
      </div>
      {!artist.releases.length && <p className="text-sm text-muted-foreground">Nenhum lançamento encontrado.</p>}
      {!artist.complete && <p className="text-sm text-muted-foreground">Discografia parcial.</p>}
      <p className="text-xs text-muted-foreground">Fonte: Spotify</p>
    </section>
  );
}

const editorialSchema = z.object({
  source: z.literal("Last.fm"),
  url: z.string().url().refine((value) => new URL(value).protocol === "https:" && ["last.fm", "www.last.fm"].includes(new URL(value).hostname)),
  summary: z.string(),
  tags: z.array(z.string()),
});

function Editorial({ kind, id }: { kind: string; id: string }) {
  const query = useQuery({
    queryKey: ["resonance", "editorial", kind, id],
    queryFn: async ({ signal }) => {
      const response = await fetchProtocol("/v2/spotify/editorial?" + new URLSearchParams({ kind, id }), { signal });
      if (!response.ok) throw Error("Contexto editorial indisponível");
      return editorialSchema.parse(await response.json());
    },
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Contexto musical</h2>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        {query.isPending ? <p role="status" className="text-sm text-muted-foreground">Buscando história e estilos…</p> : query.isError ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Contexto editorial indisponível no momento.</p>
            <button type="button" onClick={() => void query.refetch()} className="text-sm underline">Tentar novamente</button>
          </div>
        ) : query.data && (
          <>
            {query.data.summary && <details open><summary className="cursor-pointer font-medium">Sobre {kind === "album" ? "o álbum" : "o artista"}</summary><p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{query.data.summary}</p></details>}
            {query.data.tags.length > 0 && <div className="space-y-2"><h3 className="text-sm font-medium">Estilos e tags da comunidade</h3><div className="flex flex-wrap gap-2">{query.data.tags.map((tag) => <span key={tag} className="rounded-full border border-border bg-muted px-3 py-1 text-xs">{tag}</span>)}</div></div>}
            {!query.data.summary && !query.data.tags.length && <p className="text-sm text-muted-foreground">Nenhuma informação editorial encontrada.</p>}
            <a href={query.data.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline">Fonte: Last.fm <ArrowUpRight className="size-3" /></a>
          </>
        )}
      </div>
    </section>
  );
}

const culturalSchema = z.object({
  status: z.enum(["matched", "unresolved"]),
  url: z.string().url().optional(),
  name: z.string().optional(),
  disambiguation: z.string().optional(),
  firstReleaseDate: z.string().optional(),
  wikipedia: z.string().url().optional(),
  editions: z.array(z.object({
    id: z.string().uuid(), title: z.string(), date: z.string().optional(),
    country: z.string().optional(), status: z.string().optional(),
  })).optional(),
  encyclopedia: z.object({ title: z.string(), extract: z.string(), url: z.string().url(), language: z.string() }).optional(),
});

function CulturalIdentity({ kind, id }: { kind: string; id: string }) {
  const query = useQuery({
    queryKey: ["resonance", "cultural", kind, id],
    queryFn: async ({ signal }) => {
      const response = await fetchProtocol("/v2/spotify/cultural?" + new URLSearchParams({ kind, id }), { signal });
      if (!response.ok) throw Error("Identidade indisponível");
      return culturalSchema.parse(await response.json());
    },
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const data = query.data;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Identidade cultural</h2>
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-sm">
        {query.isPending ? <p role="status">Consultando MusicBrainz…</p> : query.isError ? <p className="text-muted-foreground">Identidade cultural indisponível.</p> : data?.status === "matched" ? (
          <>
            <p className="font-medium">{data.name}</p>
            {data.disambiguation && <p className="text-muted-foreground">{data.disambiguation}</p>}
            {data.firstReleaseDate && <p>Primeiro lançamento da obra: {data.firstReleaseDate}</p>}
            {!!data.editions?.length && (
              <details className="border-t border-border pt-3">
                <summary className="cursor-pointer font-medium">Edições catalogadas ({data.editions.length})</summary>
                <div className="mt-3 divide-y divide-border">
                  {data.editions.map((edition) => (
                    <a key={edition.id} href={"https://musicbrainz.org/release/" + edition.id} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3">
                      <Music2 className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block break-words font-medium">{edition.title}</span>
                        <span className="block text-xs text-muted-foreground">{[edition.date, edition.country, edition.status].filter(Boolean).join(" · ") || "Detalhes não informados"}</span>
                      </span>
                      <ArrowUpRight className="size-4 shrink-0" />
                    </a>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Fonte: MusicBrainz · Até 50 edições da obra.</p>
              </details>
            )}
            {data.encyclopedia && (
              <details open className="space-y-3 border-t border-border pt-3">
                <summary className="cursor-pointer font-medium">História e contexto</summary>
                <p className="whitespace-pre-line leading-relaxed">{data.encyclopedia.extract}</p>
                <p className="text-xs text-muted-foreground">
                  <a href={data.encyclopedia.url} target="_blank" rel="noopener noreferrer" className="underline">Wikipedia · {data.encyclopedia.title} ({data.encyclopedia.language})</a>
                  {" · "}
                  <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline">CC BY-SA 4.0</a>
                </p>
              </details>
            )}
            <div className="flex flex-wrap gap-3">
              {data.url && <a href={data.url} target="_blank" rel="noopener noreferrer" className="underline">MusicBrainz ↗</a>}
              {data.wikipedia && <a href={data.wikipedia} target="_blank" rel="noopener noreferrer" className="underline">Wikipedia ↗</a>}
            </div>
          </>
        ) : <p className="text-muted-foreground">Nenhuma correspondência inequívoca encontrada.</p>}
      </div>
    </section>
  );
}

export function SpotifyMediaDetail() {
  const { kind, href } = useLoaderData({ strict: false }) as Awaited<ReturnType<typeof loadSpotifyMedia>>;
  const id = href.split("/").pop()!;
  const metadata = useSpotifyPreview(href);
  const albumQuery = useQuery({ queryKey: ["spotify", "album", id], queryFn: ({ signal }) => fetchSpotifyAlbum(id, signal), enabled: kind === "album", staleTime: 300_000, gcTime: 300_000, retry: false });
  const artistQuery = useQuery({ queryKey: ["spotify", "artist", id], queryFn: ({ signal }) => fetchSpotifyArtist(id, signal), enabled: kind === "artist", staleTime: 300_000, gcTime: 300_000, retry: false });
  const album = albumQuery.data;
  const artistDetail = artistQuery.data;
  const [blob, setBlob] = useState<string>();
  useEffect(() => {
    setBlob(undefined);
    if (!metadata?.image || metadata.imageAsset) return;
    const url = URL.createObjectURL(metadata.image);
    setBlob(url);
    return () => URL.revokeObjectURL(url);
  }, [metadata]);
  const cover = metadata?.imageAsset ?? album?.images[0]?.url ?? artistDetail?.images[0]?.url ?? blob;
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 pb-24 pt-4">
      <header className="relative isolate overflow-hidden rounded-3xl bg-neutral-900 p-5 text-white">
        {cover && <img src={cover} alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-30 blur-3xl" />}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
          <div className="grid aspect-square w-40 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/10 shadow-xl sm:w-48">
            {cover ? <img src={cover} alt="" className="size-full object-cover" /> : <Music2 className="size-12" />}
          </div>
          <div className="min-w-0 space-y-3">
            <p className="text-xs text-white/70">Resonance · {labels[kind]}</p>
            <h1 className="break-words text-2xl font-bold sm:text-3xl">{album?.name || artistDetail?.name || metadata?.title || labels[kind]}</h1>
            {album && (
              <>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {album.artists.map((artist) => (
                    <Link key={artist.id} to="/media/$kind/$id" params={{ kind: "artist", id: artist.id }} className="text-sm font-medium hover:underline">
                      {artist.name}
                    </Link>
                  ))}
                </div>
                <p className="text-xs text-white/70">
                  {[album.release_date, album.total_tracks + " faixas", album.complete ? duration(album.tracks.reduce((sum, track) => sum + track.duration_ms, 0)) : undefined].filter(Boolean).join(" · ")}
                </p>
                {album.label && <p className="text-xs text-white/70">{album.label}</p>}
              </>
            )}
            {metadata?.description && <p className="text-sm text-white/80">{metadata.description}</p>}
            <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-neutral-900">Abrir no Spotify <ArrowUpRight className="size-4" /></a>
          </div>
        </div>
      </header>
      {(kind === "album" || kind === "artist") && <Editorial kind={kind} id={href.split("/").pop()!} />}
      {(kind === "album" || kind === "artist") && <CulturalIdentity kind={kind} id={href.split("/").pop()!} />}
      {kind === "album" && <MusicVideos key={href} kind="album" id={href.split("/").pop()!} title={album?.name ?? metadata?.title ?? ""} artist={album?.artists.map((artist) => artist.name).join(" ") ?? ""} />}
      {kind === "playlist" && <PlaylistTracks key={id} id={id} />}
      {artistDetail && <ArtistDiscography artist={artistDetail} />}
      {kind === "artist" && !artistDetail && <p role="status" className="text-sm text-muted-foreground">{artistQuery.isPending ? "Carregando discografia…" : "Discografia indisponível."}</p>}
      {album ? <AlbumTracks album={album} /> : kind === "album" && (
        <p role="status" className="rounded-2xl border border-border p-4 text-sm text-muted-foreground">
          {albumQuery.isPending ? "Carregando faixas…" : "Metadados completos indisponíveis. A prévia do álbum continua acessível."}
        </p>
      )}
    </main>
  );
}
