import { useMemo, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { contextLabels, type ContextKind, type LifeContext } from "./context-domain";
import type { LifeEntry } from "./store";
import { ContextEditor } from "./ContextEditor";
import { ContextIdentity } from "./ContextIdentity";
import { contextCounts } from "./life-context-view";
import { foldMemoryText, memoryDate } from "./life-timeline";
import { useLifeViewState } from "./life-view-state";
import { chapterCoverEntries } from "./life-covers";
import { MemoryCover } from "./MemoryCover";
import { LifeLoading } from "./LifeReadState";

const groups: { kind: ContextKind; label: string }[] = [
  { kind: "person", label: "Pessoas" },
  { kind: "chapter", label: "Capítulos da vida" },
  { kind: "relationship", label: "Relacionamentos" },
];

export function ContextLibrary({ contexts, entries, onSelect }: {
  contexts: LifeContext[] | undefined;
  entries: LifeEntry[] | undefined;
  onSelect: (context: LifeContext) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useLifeViewState("context:query", "");
  const [kind, setKind] = useLifeViewState<ContextKind | "all">("context:kind", "all");
  const covers = useMemo(() => chapterCoverEntries(entries ?? []), [entries]);
  const counts = useMemo(() => contextCounts(contexts ?? [], entries ?? []), [contexts, entries]);
  const visible = (contexts ?? []).filter((item) =>
    (kind === "all" || item.kind === kind) &&
    foldMemoryText(item.name).includes(foldMemoryText(query.trim())),
  ).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return (
    <section className="min-w-0 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-2xl tracking-tight">Pessoas e capítulos</h2>
        <Button variant="outline" size="icon" className="size-11 shrink-0 rounded-full"
          aria-label="Adicionar contexto" onClick={() => setCreating(true)}><Plus className="size-5" /></Button>
      </div>
      {creating && <ContextEditor entry={null}
        people={contexts?.filter((item) => item.kind === "person") ?? []}
        onClose={() => setCreating(false)} />}
      <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border/70 bg-card px-3 focus-within:ring-2 focus-within:ring-ring">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <input type="search" aria-label="Buscar contextos" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar pessoas e capítulos" className="min-w-0 flex-1 bg-transparent text-base outline-none" />
      </label>
      <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Tipos de contexto">
        <Button variant={kind === "all" ? "default" : "outline"} className="min-h-11 shrink-0 rounded-full" aria-pressed={kind === "all"} onClick={() => setKind("all")}>Todos</Button>
        {groups.map((group) => <Button key={group.kind} variant={kind === group.kind ? "default" : "outline"}
          className="min-h-11 shrink-0 rounded-full" aria-pressed={kind === group.kind} onClick={() => setKind(group.kind)}>{contextLabels[group.kind]}</Button>)}
      </div>
      {!contexts && <LifeLoading label="Abrindo contextos…" />}
      {contexts && visible.length === 0 && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        {contexts.length ? "Nenhum contexto encontrado." : "Adicione as pessoas e os capítulos que fazem parte da sua história."}
      </p>}
      {groups.map((group) => {
        const items = visible.filter((item) => item.kind === group.kind);
        if (!items.length) return null;
        return <section key={group.kind} className="space-y-2">
          <h3 className="font-serif text-xl">{group.label}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {items.map((item) => <button key={item.id} type="button" onClick={() => onSelect(item)}
              className="min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-accent">
              {item.kind === "chapter" && <div className="mb-3"><MemoryCover entryIds={covers.get(item.id) ?? []} placeholder /></div>}
              <div className="flex min-w-0 items-center gap-3">
              <ContextIdentity context={item} />
              <span className="min-w-0 flex-1 space-y-1">
                <span className="block break-words font-medium">{item.name}</span>
                {item.temporal.precision !== "unknown" && <span className="block text-xs text-muted-foreground">{memoryDate(item.temporal)}</span>}
                {item.kind === "relationship" && <span className="block truncate text-xs text-muted-foreground">{contexts?.find((person) => person.id === item.personId)?.name ?? "Pessoa indisponível"}</span>}
                {entries && <span className="block text-xs text-muted-foreground">{counts.get(item.id) ?? 0} lembranças</span>}
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </div>
            </button>)}
          </div>
        </section>;
      })}
    </section>
  );
}
