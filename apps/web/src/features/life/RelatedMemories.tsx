import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { ChevronRight, Link2 } from "lucide-react";
import { saveEntry, type LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { filterMemories, memoryDate, memoryTitle } from "./life-timeline";

export function RelatedMemories({ entry, entries, contexts, onOpen, onEdit }: {
  entry: LifeEntry; entries: LifeEntry[]; contexts: LifeContext[];
  onOpen: (id: string) => void; onEdit: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [contextId, setContextId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const common = contexts.filter((context) => entry.contextIds?.includes(context.id));
  const others = entries.filter((item) => item.id !== entry.id);
  const related = filterMemories(others.filter((item) =>
    common.some((context) => item.contextIds?.includes(context.id)),
  ), contexts, "", "all", "", false);
  const selectedContext = common.find((item) => item.id === contextId);
  const candidates = selectedContext ? filterMemories(others.filter((item) =>
    !item.contextIds?.includes(selectedContext.id),
  ), contexts, query, "all", "", false).slice(0, 12) : [];
  const target = candidates.find((item) => item.id === targetId);

  async function link() {
    if (!target || !selectedContext || busy) return;
    setBusy(true);
    setStatus("");
    try {
      // A shared explicit context is the existing durable relationship contract.
      await saveEntry({ ...target, contextIds: [...new Set([...(target.contextIds ?? []), selectedContext.id])], updatedAt: Date.now() }, target);
      setAdding(false);
      setTargetId("");
      setStatus("Lembrança vinculada ao contexto.");
    } catch {
      setStatus("Não foi possível vincular. Revise a lembrança e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-serif text-xl">Lembranças relacionadas</h2>
        <Button size="icon" variant="outline" className="size-11 shrink-0" aria-label="Vincular lembrança" onClick={() => common.length ? setAdding(!adding) : onEdit()}><Link2 className="size-4" /></Button>
      </div>
      {!related.length && <p className="text-sm text-muted-foreground">{common.length ? "Nenhuma outra lembrança neste contexto." : "Adicione uma pessoa ou capítulo para conectar lembranças."}</p>}
      {related.slice(0, 5).map((item) => <button key={item.id} type="button" onClick={() => onOpen(item.id)} className="flex w-full min-w-0 items-center gap-2 rounded-xl border border-border/60 bg-card p-3 text-left focus-visible:ring-2 focus-visible:ring-ring">
        <span className="min-w-0 flex-1"><span className="block line-clamp-2 break-words text-sm font-medium">{memoryTitle(item)}</span><span className="block text-xs text-muted-foreground">{memoryDate(item.temporal)} · {common.filter((context) => item.contextIds?.includes(context.id)).map((context) => context.name).join(", ")}</span></span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>)}
      {related.length > 5 && <p className="text-xs text-muted-foreground">Mais {related.length - 5} nos perfis dos contextos.</p>}
      {adding && <form className="space-y-3 rounded-xl border border-border/70 bg-card p-3" onSubmit={(event) => { event.preventDefault(); void link(); }}>
        <p className="text-sm">Escolha um contexto compartilhado. A associação não altera o texto da outra lembrança.</p>
        <select aria-label="Contexto compartilhado" value={contextId} disabled={busy} onChange={(event) => { setContextId(event.target.value); setTargetId(""); }} className="min-h-11 w-full rounded-lg border border-border bg-background px-2 text-base">
          <option value="">Selecionar contexto</option>{common.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        {selectedContext && <>
          <input type="search" aria-label="Buscar lembrança para vincular" value={query} disabled={busy} onChange={(event) => { setQuery(event.target.value); setTargetId(""); }} placeholder="Buscar lembrança" className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" />
          <select aria-label="Lembrança a vincular" value={targetId} disabled={busy} onChange={(event) => setTargetId(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-background px-2 text-base">
            <option value="">Selecionar lembrança</option>{candidates.map((item) => <option key={item.id} value={item.id}>{memoryTitle(item).slice(0, 100)}</option>)}
          </select>
        </>}
        <Button type="submit" className="min-h-11 w-full" disabled={!target || !selectedContext || busy}>{busy ? "Vinculando…" : "Vincular ao contexto"}</Button>
      </form>}
      {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
    </section>
  );
}
