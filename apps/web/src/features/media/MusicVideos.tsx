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

export function MusicVideos({ title, artist }: { title: string; artist: string }) {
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
        <p className="text-xs text-muted-foreground">Vídeos selecionados manualmente. A associação ainda não é persistida.</p>
      </div>
    </section>
  );
}
