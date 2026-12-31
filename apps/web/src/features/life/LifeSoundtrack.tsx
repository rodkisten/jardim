import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { Headphones, ExternalLink } from "lucide-react";
import { musicDB } from "../../utils/music-insights-local";
import { spotifyPlayback, spotifyTrackUrl, soundtrackLimit, summarizeSoundtrack } from "./life-soundtrack";

export function LifeSoundtrack({ start, end }: { start: string; end: string }) {
  const [attempt, setAttempt] = useState(0);
  const read = useLiveQuery(async () => {
    try {
      const rows = await musicDB.listening.where("localDate")
        .between(start, end, true, true).reverse()
        .filter(spotifyPlayback).limit(soundtrackLimit + 1).toArray();
      return { ok: true as const, start, end, summary: summarizeSoundtrack(rows) };
    } catch {
      return { ok: false as const, start, end };
    }
  }, [start, end, attempt]);
  const current = read?.start === start && read.end === end ? read : undefined;
  const summary = current?.ok ? current.summary : undefined;

  return (
    <section className="min-w-0 space-y-3 rounded-2xl border border-border/70 bg-card p-4">
      <div className="flex items-center gap-2">
        <Headphones aria-hidden="true" className="size-5 shrink-0 text-primary" />
        <h2 className="font-serif text-xl tracking-tight">Trilha sonora do período</h2>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Histórico local do Spotify, conforme as datas da fonte. Não confirma que uma música tocou durante uma lembrança.
      </p>
      {!current && <p role="status" className="text-sm text-muted-foreground">Consultando escutas locais…</p>}
      {current?.ok === false && <div role="alert" className="space-y-2 text-sm">
        <p>Histórico local indisponível.</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</Button>
      </div>}
      {summary?.plays === 0 && <p className="text-sm text-muted-foreground">Nenhuma reprodução disponível neste período.</p>}
      {summary && summary.plays > 0 && <>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-muted/45 p-3"><p className="text-2xl font-semibold tabular-nums">{summary.plays.toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">reproduções {summary.truncated ? "da amostra" : "registradas"}</p></div>
          <div className="rounded-xl bg-muted/45 p-3"><p className="text-2xl font-semibold tabular-nums">{summary.tracks.toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">faixas distintas</p></div>
        </div>
        {summary.truncated && <p className="text-xs text-muted-foreground">Amostra limitada a {soundtrackLimit.toLocaleString("pt-BR")} reproduções, em ordem decrescente de data.</p>}
        <h3 className="text-sm font-medium">Mais ouvidas {summary.truncated ? "na amostra" : "no histórico local"}</h3>
        <ol className="divide-y divide-border/60">
          {summary.top.map((track) => {
            const href = spotifyTrackUrl(track.trackId);
            return <li key={track.trackId} className="flex min-w-0 items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">{track.title}</p>
                <p className="break-words text-xs text-muted-foreground">{track.artist} · {track.count} {track.count === 1 ? "escuta" : "escutas"}</p>
              </div>
              {href && <a href={href} target="_blank" rel="noopener noreferrer" aria-label={"Abrir " + track.title + " no Spotify"} className="grid size-11 shrink-0 place-items-center rounded-full text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"><ExternalLink aria-hidden="true" className="size-4" /></a>}
            </li>;
          })}
        </ol>
        <details className="rounded-xl border border-border/60 p-3">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Escutas recentes disponíveis</summary>
          {summary.recent.map((row) => <div key={row.id} className="space-y-1 border-t border-border/60 py-2">
            <p className="break-words text-sm">{row.title} · {row.artist}</p>
            <p className="text-xs text-muted-foreground">{row.localDate.split("-").reverse().join("/")}</p>
          </div>)}
        </details>
      </>}
    </section>
  );
}
