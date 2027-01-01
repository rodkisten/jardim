import { useMemo, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { ArrowLeft, Pencil, ChevronRight, Plus } from "lucide-react";
import type { LifeContext } from "./context-domain";
import { contextLabels } from "./context-domain";
import type { LifeEntry } from "./store";
import { ContextEditor } from "./ContextEditor";
import { ContextIdentity } from "./ContextIdentity";
import { contextMemories } from "./life-context-view";
import { memoryDate } from "./life-timeline";
import { EntryList } from "./EntryList";
import { useLifeViewState } from "./life-view-state";
import { MemoryAlbum } from "./MemoryAlbum";
import { MemoryCover } from "./MemoryCover";
import { chapterCoverEntries } from "./life-covers";
import { LifeLoading } from "./LifeReadState";
import { SemanticConnections } from "./SemanticConnections";

export function ContextDetail({ context, contexts, entries, onBack, backLabel = "Voltar", onContext, onMemory, onCapture, onSemanticSearch }: {
  context: LifeContext;
  contexts: LifeContext[];
  entries: LifeEntry[] | undefined;
  onBack: () => void; backLabel?: string;
  onContext: (context: LifeContext) => void;
  onMemory: (entry: LifeEntry) => void;
  onCapture: () => void;
  onSemanticSearch: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [view, setView] = useLifeViewState<"events" | "seeds" | "album">("context:view", "events");
  const inbox = view === "seeds";
  const memories = useMemo(() => entries && contextMemories(context, contexts, entries), [context, contexts, entries]);
  const memoryIds = useMemo(() => memories?.map((entry) => entry.id) ?? [], [memories]);
  const covers = useMemo(() => chapterCoverEntries(memories ?? []), [memories]);
  const related = contexts.filter((item) =>
    context.kind === "person" ? item.kind === "relationship" && item.personId === context.id :
      context.kind === "relationship" && item.id === context.personId && item.kind === "person",
  );
  const events = memories?.filter((entry) => entry.kind === "event");
  const seeds = memories?.filter((entry) => entry.kind === "seed");
  return (
    <article className="min-w-0 space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" className="min-h-11 -ml-2" onClick={onBack}><ArrowLeft className="size-4" /> {backLabel}</Button>
        <Button variant="outline" className="min-h-11" onClick={() => setEditing(true)}><Pencil className="size-4" /> Editar</Button>
      </div>
      <header className="flex flex-col items-center gap-3 rounded-3xl border border-border/60 bg-card px-4 py-8 text-center">
        {context.kind === "chapter" && <div className="w-full"><MemoryCover entryIds={covers.get(context.id) ?? []} placeholder /></div>}
        <ContextIdentity context={context} large />
        <p className="text-xs text-muted-foreground">{contextLabels[context.kind]}</p>
        <h1 className="max-w-full break-words font-serif text-4xl leading-tight tracking-tight">{context.name}</h1>
        {context.temporal.precision !== "unknown" && <p className="text-sm text-muted-foreground">{memoryDate(context.temporal)}</p>}
        {memories && <p className="text-sm tabular-nums text-muted-foreground">{memories.length} {memories.length === 1 ? "lembrança" : "lembranças"}</p>}
        {context.kind === "person" && related.length > 0 && <p className="text-xs text-muted-foreground">Inclui lembranças vinculadas aos relacionamentos abaixo.</p>}
      </header>
      {editing && <ContextEditor entry={context} people={contexts.filter((item) => item.kind === "person")} onClose={() => setEditing(false)} />}
      {related.length > 0 && <section className="space-y-2">
        <h2 className="font-serif text-xl">{context.kind === "person" ? "Relacionamentos" : "Pessoa"}</h2>
        {related.map((item) => <button type="button" key={item.id} onClick={() => onContext(item)} className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-card p-3 text-left focus-visible:ring-2 focus-visible:ring-ring">
          <ContextIdentity context={item} /><span className="min-w-0 flex-1 break-words">{item.name}</span><ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </button>)}
      </section>}
      {entries && memories && memories.length > 0 && (
        <SemanticConnections
          title="Possíveis conexões fora deste contexto"
          description="Até três lembranças vinculadas servem de referência. Os resultados não adicionam pessoas ou contextos automaticamente."
          entries={entries}
          contexts={contexts}
          anchorIds={memoryIds.slice(0, 3)}
          excludedIds={memoryIds}
          onOpen={(id) => {
            const entry = entries.find((item) => item.id === id);
            if (entry) onMemory(entry);
          }}
          onContext={onContext}
          onSearch={onSemanticSearch}
        />
      )}
      <Button className="min-h-12 w-full rounded-xl" onClick={onCapture}><Plus className="size-5" /> Nova lembrança neste contexto</Button>
      <div className="grid grid-cols-3 gap-1.5" aria-label="Lembranças do contexto">
        <Button className="min-h-11 min-w-0 px-1 text-xs" variant={view === "events" ? "default" : "outline"} aria-pressed={view === "events"} onClick={() => setView("events")}>Eventos{events ? " · " + events.length : ""}</Button>
        <Button className="min-h-11 min-w-0 px-1 text-xs" variant={inbox ? "default" : "outline"} aria-pressed={inbox} onClick={() => setView("seeds")}>Sementes{seeds ? " · " + seeds.length : ""}</Button>
        <Button className="min-h-11 min-w-0 px-1 text-xs" variant={view === "album" ? "default" : "outline"} aria-pressed={view === "album"} onClick={() => setView("album")}>Acervo</Button>
      </div>
      {view === "album" ? memories ? <MemoryAlbum entryIds={memoryIds} onMemory={(id) => {
        const entry = memories.find((item) => item.id === id);
        if (entry) onMemory(entry);
      }} /> : <LifeLoading label="Abrindo lembranças vinculadas…" /> :
        <EntryList key={context.id + String(inbox)} entries={inbox ? seeds : events} contexts={contexts}
          inbox={inbox} title={inbox ? "Sementes vinculadas" : "Timeline"} scoped onSelect={onMemory} onCapture={onCapture} />}
    </article>
  );
}
