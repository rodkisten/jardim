import { useLoaderData } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowUpRight, Music2 } from "lucide-react";
import type { loadSpotifyMedia } from "./spotify-media-data";

const labels: Record<string, string> = {
  album: "Álbum", playlist: "Playlist", episode: "Episódio", show: "Podcast", artist: "Artista",
};

export function SpotifyMediaDetail() {
  const { kind, href, metadata } = useLoaderData({ strict: false }) as Awaited<ReturnType<typeof loadSpotifyMedia>>;
  const [blob, setBlob] = useState<string>();
  useEffect(() => {
    setBlob(undefined);
    if (!metadata?.image || metadata.imageAsset) return;
    const url = URL.createObjectURL(metadata.image);
    setBlob(url);
    return () => URL.revokeObjectURL(url);
  }, [metadata]);
  const cover = metadata?.imageAsset ?? blob;
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 pb-24 pt-4">
      <header className="relative isolate overflow-hidden rounded-3xl bg-neutral-900 p-6 text-white">
        {cover && <img src={cover} alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-30 blur-3xl" />}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
          <div className="grid size-48 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/10">
            {cover ? <img src={cover} alt="" className="size-full object-cover" /> : <Music2 className="size-12" />}
          </div>
          <div className="space-y-3">
            <p className="text-sm text-white/70">Spotify · {labels[kind]}</p>
            <h1 className="text-3xl font-bold">{metadata?.title || labels[kind]}</h1>
            {metadata?.description && <p className="text-sm text-white/80">{metadata.description}</p>}
            <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-neutral-900">Abrir no Spotify <ArrowUpRight className="size-4" /></a>
          </div>
        </div>
      </header>
    </main>
  );
}
