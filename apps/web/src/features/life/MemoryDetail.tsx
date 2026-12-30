import { Button } from "@rodkisten/girassol/react";
import { ArrowLeft, Pencil, CalendarDays } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { type LifeEntry } from "./store";
import { memorySyncStatus } from "./life-status";
import { memoryDate } from "./life-timeline";
import { ContextLabels } from "./ContextLabels";
import { MemoryAlbum } from "./MemoryAlbum";
import { mediaMarkerId } from "../../utils/markdown-media";

function narrativeText(value: string) {
  return value.split("\n").filter((line) => !mediaMarkerId(line)).join("\n").trim();
}

export function MemoryDetail({ entry, onBack, onEdit }: {
  entry: LifeEntry; onBack: () => void; onEdit: () => void;
}) {
  const status = useLiveQuery(() => memorySyncStatus(entry), [entry]);
  const narrative = narrativeText(entry.narrative);
  return (
    <article className="min-w-0 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" className="min-h-11 -ml-2" onClick={onBack}><ArrowLeft className="size-4" /> Voltar</Button>
        <Button variant="outline" className="min-h-11" onClick={onEdit}><Pencil className="size-4" /> {entry.kind === "seed" ? "Organizar" : "Editar"}</Button>
      </div>
      <header className="space-y-3">
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays aria-hidden="true" className="size-4" />{memoryDate(entry.temporal)}</p>
        <h1 className="break-words font-serif text-3xl leading-tight tracking-tight sm:text-4xl">{entry.title || "Lembrança"}</h1>
        <ContextLabels ids={entry.contextIds ?? []} />
      </header>
      <section className="space-y-3 rounded-2xl border border-border/70 bg-card p-4 sm:p-6">
        <h2 className="text-xs font-medium text-muted-foreground">{entry.kind === "seed" ? "Semente" : "Recordação original"}</h2>
        <p className="whitespace-pre-wrap break-words font-serif text-lg leading-relaxed">{entry.original}</p>
        {narrative && narrative !== entry.original.trim() && <>
          <h2 className="border-t border-border/60 pt-4 text-xs font-medium text-muted-foreground">História</h2>
          <p className="whitespace-pre-wrap break-words text-base leading-relaxed">{narrative}</p>
        </>}
      </section>
      <MemoryAlbum entryId={entry.id} />
      <p role="status" className="text-xs text-muted-foreground">{status ?? "Consultando sincronização…"}</p>
    </article>
  );
}
