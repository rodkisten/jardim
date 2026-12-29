import { Button, Card, CardContent } from "@rodkisten/girassol/react";
import { useLiveQuery } from "dexie-react-hooks";
import { memorySyncStatus } from "./life-status";
import { type LifeEntry } from "./store";
import { describeDate } from "./temporal";
import { ContextLabels } from "./ContextLabels";
import { MemoryAlbum } from "./MemoryAlbum";

function MemorySyncLabel({ entry }: { entry: LifeEntry }) {
  const status = useLiveQuery(() => memorySyncStatus(entry), [entry]);
  return <p className="text-xs text-muted-foreground">{status ?? "Consultando sincronização…"}</p>;
}

export function EntryList({
  title,
  entries,
  onSelect,
}: {
  title: string;
  entries: LifeEntry[] | undefined;
  onSelect: (entry: LifeEntry) => void;
}) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">{title}</h2>
      {!entries && <p role="status">Carregando…</p>}
      {entries?.length === 0 && (
        <p className="text-muted-foreground">Nenhuma lembrança.</p>
      )}
      {entries?.map((entry) => (
        <Card key={entry.id} className="border-l-2 border-l-primary">
          <CardContent className="space-y-2 p-4">
            <p className="text-sm text-muted-foreground">
              {describeDate(entry.temporal)}
            </p>
            <p className="break-words font-medium">
              {entry.title || entry.original}
            </p>
            {entry.narrative && (
              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                {entry.narrative}
              </p>
            )}
            <MemorySyncLabel entry={entry} />
            <ContextLabels ids={entry.contextIds ?? []} />
            <MemoryAlbum entryId={entry.id} />
            <Button variant="outline" onClick={() => onSelect(entry)}>
              {entry.kind === "seed" ? "Transformar em evento" : "Editar"}
            </Button>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
