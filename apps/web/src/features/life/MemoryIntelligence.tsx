import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { musicDB } from "../../utils/music-insights-local";
import type { LifeEntry } from "./store";
import { memoryDate, memoryTitle } from "./life-timeline";
import { overlaps, temporalBounds } from "./life-intelligence";

async function soundtrack(entry: LifeEntry) {
  const bounds = temporalBounds(entry.temporal);
  if (!bounds) return [];
  return musicDB.listening
    .where("localDate")
    .between(bounds.start, bounds.end, true, true)
    .filter((row) => row.provider === "spotify" && row.source === "playback")
    .reverse()
    .limit(12)
    .toArray();
}

export function MemoryIntelligence({
  entry,
  entries,
  onOpen,
}: {
  entry: LifeEntry;
  entries: LifeEntry[];
  onOpen: (id: string) => void;
}) {
  const music = useLiveQuery(
    () => soundtrack(entry).catch(() => null),
    [entry],
  );
  const nearby = entries
    .filter((item) => item.id !== entry.id && overlaps(entry.temporal, item.temporal))
    .slice(0, 5);
  if (!temporalBounds(entry.temporal)) return null;
  return (
    <section className="min-w-0 space-y-3 rounded-2xl border border-border p-4">
      <h2 className="font-serif text-xl">Redescobertas</h2>
      <p className="text-xs text-muted-foreground">
        Sugestões por período registrado, não vínculos confirmados.
      </p>
      {nearby.map((item) => (
        <Button
          key={item.id}
          variant="outline"
          className="h-auto min-h-11 w-full justify-start whitespace-normal text-left"
          onClick={() => onOpen(item.id)}
        >
          <span className="min-w-0 break-words">
            {memoryTitle(item)} · {memoryDate(item.temporal)}
          </span>
        </Button>
      ))}
      {!nearby.length && (
        <p className="text-sm text-muted-foreground">
          Nenhuma outra lembrança com período sobreposto.
        </p>
      )}
      <h3 className="font-medium">Spotify no período</h3>
      <p className="text-xs text-muted-foreground">
        Histórico local, até 12 reproduções. Datas conforme a fonte.
      </p>
      {music === undefined && <p>Consultando histórico…</p>}
      {music === null && <p>Histórico indisponível.</p>}
      {music?.length === 0 && <p>Nenhuma reprodução registrada.</p>}
      {music?.map((row) => (
        <div key={row.id} className="min-w-0 border-t border-border/60 py-2">
          <p className="break-words text-sm">{row.title} · {row.artist}</p>
          <p className="text-xs text-muted-foreground">{row.localDate}</p>
        </div>
      ))}
    </section>
  );
}
