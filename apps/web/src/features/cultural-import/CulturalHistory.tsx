import { Link } from "@tanstack/react-router";
import { startSpotifyNavigation } from "../../utils/spotify-performance";
import { DisplayDate } from "../../components/DisplayDate";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { CulturalArtwork } from "./CulturalArtwork";
import { culturalLibrary } from "./library";
import { readSpotifyAlbumHints } from "../../utils/spotify-artwork";
import { measureAsync } from "../../app/observability/performance";
import { Button } from "../../components/ui/button";

const pageSize = 50;
export function CulturalHistory() {
  const [page, setPage] = useState(0);
  const result = useLiveQuery(() => measureAsync("spotify.history.local", async () => {
    const [items, total] = await Promise.all([
      culturalLibrary.plays
        .orderBy("timestamp")
        .reverse()
        .offset(page * pageSize)
        .limit(pageSize)
        .toArray(),
      culturalLibrary.plays.count(),
    ]);
    return { items, total };
  }), [page]);
  const uris = useMemo(() => result?.items.map((item) => item.uri) ?? [], [result]);
  const albumHints = useLiveQuery(() => readSpotifyAlbumHints(uris), [uris]);
  if (!result)
    return (
      <p className="text-sm text-muted-foreground">
        Carregando histórico cultural…
      </p>
    );
  if (!result.total) return null;
  return (
    <section className="space-y-3" aria-label="Histórico cultural privado">
      <header>
        <h2 className="jardim-editorial text-xl">Histórico cultural</h2>
        <p className="text-xs text-muted-foreground">
          {result.total.toLocaleString("pt-BR")} reproduções privadas
        </p>
      </header>
      <div className="divide-y rounded-xl border bg-card">
        {result.items.map((play) => {
          return (
            <article key={play.id} className="flex items-center gap-3 p-3">
              <CulturalArtwork play={play} albumId={albumHints?.get(play.uri ?? "")} enabled={albumHints !== undefined} />
              <div className="min-w-0 flex-1">
                {play.provider === "spotify" && /^spotify:track:[A-Za-z0-9]{22}$/.test(play.uri ?? "") ? <Link to="/media/track/$id" params={{ id: play.uri!.split(":")[2] }} onClick={() => startSpotifyNavigation("/media/track/" + play.uri!.split(":")[2])} className="block truncate text-sm font-medium hover:underline">{play.title}</Link> : play.provider === "spotify" && /^spotify:episode:[A-Za-z0-9]{22}$/.test(play.uri ?? "") ? <Link to="/media/$kind/$id" params={{ kind: "episode", id: play.uri!.split(":")[2] }} onClick={() => startSpotifyNavigation("/media/episode/" + play.uri!.split(":")[2])} className="block truncate text-sm font-medium hover:underline">{play.title}</Link> : <p className="truncate text-sm font-medium">{play.title}</p>}
                <p className="truncate text-xs text-muted-foreground">
                  {[
                    play.creator,
                    play.album,
                    play.provider === "spotify" ? "Spotify" : "Netflix",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <time
                  className="text-xs text-muted-foreground"
                  dateTime={play.timestamp}
                >
                  {<DisplayDate value={play.timestamp} />}
                </time>
              </div>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {Math.floor(play.durationMs / 60000)} min
              </span>
            </article>
          );
        })}
      </div>
      <nav
        className="flex items-center justify-between gap-2"
        aria-label="Páginas do histórico cultural"
      >
        <Button
          variant="outline"
          disabled={page === 0}
          onClick={() => setPage((p) => p - 1)}
        >
          Anterior
        </Button>
        <span className="text-xs text-muted-foreground">
          {page + 1} / {Math.ceil(result.total / pageSize)}
        </span>
        <Button
          variant="outline"
          disabled={(page + 1) * pageSize >= result.total}
          onClick={() => setPage((p) => p + 1)}
        >
          Próxima
        </Button>
      </nav>
    </section>
  );
}
