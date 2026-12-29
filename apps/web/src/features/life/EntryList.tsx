import { Button, Card, CardContent } from "@rodkisten/girassol/react";
import { type LifeEntry } from "./store";
import { describeDate } from "./temporal";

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
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      {!entries && <p role="status">Carregando…</p>}
      {entries?.length === 0 && (
        <p className="text-muted-foreground">Nenhuma lembrança.</p>
      )}
      {entries?.map((entry) => (
        <Card key={entry.id}>
          <CardContent className="space-y-2 p-4">
            <p className="text-sm text-muted-foreground">
              {describeDate(entry.temporal)}
            </p>
            <p className="break-words">{entry.title || entry.original}</p>
            <Button variant="outline" onClick={() => onSelect(entry)}>
              {entry.kind === "seed" ? "Transformar em evento" : "Editar"}
            </Button>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
