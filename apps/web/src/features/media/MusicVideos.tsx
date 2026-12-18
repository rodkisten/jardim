import { useQuery } from "@tanstack/react-query";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { z } from "zod";
import { useState } from "react";
import { ArrowUpRight, Youtube } from "lucide-react";

function videoId(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return;
    const id = url.hostname === "youtu.be" ? url.pathname.slice(1)
      : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)
        ? url.searchParams.get("v") : undefined;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : undefined;
  } catch {
    return;
  }
}

export function MusicVideos({ title, artist, kind, id }: { title: string; artist: string; kind: "track" | "album"; id: string }) {
  const discovery = useQuery({
    queryKey: ["resonance", "videos", kind, id],
    queryFn: async ({ signal }) => {
      const response = await fetchProtocol("/v2/spotify/videos?" + new URLSearchParams({ kind, id }), { signal });
      if (!response.ok) throw Error("Descoberta indisponível");
      return z.object({ videos: z.array(z.object({
        id: z.string().regex(/^[A-Za-z0-9_-]{11}$/), title: z.string(), channel: z.string(),
      })) }).parse(await response.json());
    },
    staleTime: 3600000,
    retry: false,
  });
  const [url, setUrl] = useState("");
  const [selected, setSelected] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">Videoteca</h2>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap gap-2">
          {["official music video", "live", "lyric video"].map((kind) => (
            <a key={kind} href={"https://www.youtube.com/results?" + new URLSearchParams({ search_query: [artist, title, kind].join(" ") })} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-xs">
              <Youtube className="size-4" />{kind === "live" ? "Ao vivo" : kind === "lyric video" ? "Lyric videos" : "Clipes oficiais"}<ArrowUpRight className="size-3" />
            </a>
          ))}
        </div>
        {discovery.isPending && <p role="status" className="text-sm text-muted-foreground">Buscando vídeos relacionados…</p>}
        {discovery.isError && <p className="text-sm text-muted-foreground">Descoberta automática indisponível. Use a busca manual.</p>}
        {!!discovery.data?.videos.length && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {discovery.data.videos.map((video) => <button key={video.id} type="button" onClick={() => setSelected(video.id)} className="space-y-2 text-left" aria-pressed={selected === video.id}>
            <img src={"https://i.ytimg.com/vi/" + video.id + "/mqdefault.jpg"} alt="" loading="lazy" className="aspect-video w-full rounded-xl object-cover" />
            <span className="line-clamp-2 text-sm font-medium">{video.title}</span>
            <span className="block text-xs text-muted-foreground">{video.channel}</span>
          </button>)}
        </div>}
        <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          const id = videoId(url);
          setInvalid(!id);
          if (id) setSelected(id);
        }}>
          <label className="block text-sm font-medium">Assistir a um vídeo no Jardim
            <input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Cole o link do YouTube" className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-sm" required />
          </label>
          {invalid && <p role="alert" className="text-xs text-muted-foreground">Informe um link válido de vídeo do YouTube.</p>}
          <button type="submit" className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground">Abrir player</button>
        </form>
        {selected && <div className="space-y-2">
          <iframe key={selected} src={"https://www.youtube-nocookie.com/embed/" + selected} title="Player oficial do YouTube" className="aspect-video w-full rounded-xl border-0" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          <a href={"https://www.youtube.com/watch?v=" + selected} target="_blank" rel="noopener noreferrer" className="text-xs underline">Abrir no YouTube</a>
        </div>}
        <p className="text-xs text-muted-foreground">Sugestões do YouTube, não verificadas como oficiais. A seleção ainda não é persistida.</p>
      </div>
    </section>
  );
}
