import { useDeferredValue, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@rodkisten/girassol/react";
import { Search, GitCompare, ChevronRight } from "lucide-react";
import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { filterMemories, memoryDate, memoryTitle } from "./life-timeline";
import { memoryConnections } from "./life-retrospective";
import { useLifeViewState } from "./life-view-state";
import { EvidenceRecord, InvestigationConnections } from "./InvestigationEvidence";
import { ContextLinkReview } from "./ContextLinkReview";
import type { ContextLinkReviewSnapshot } from "./life-investigation";

function MemoryChoice({ entry, reason, onSelect }: {
  entry: LifeEntry;
  reason?: string;
  onSelect: () => void;
}) {
  return (
    <button type="button" onClick={onSelect} className="flex min-h-14 w-full min-w-0 items-center gap-2 rounded-xl border border-border/70 bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="min-w-0 flex-1">
        <span className="block line-clamp-2 break-words text-sm font-medium">{memoryTitle(entry)}</span>
        <span className="block text-xs text-muted-foreground">{memoryDate(entry.temporal)}</span>
        {reason && <span className="mt-1 block text-xs text-primary">{reason}</span>}
      </span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

export function LifeInvestigation({ entries, contexts, initialAnchorId = "", initialCandidateId = "", onOpen, onContext }: {
  entries: LifeEntry[];
  contexts: LifeContext[];
  initialAnchorId?: string;
  initialCandidateId?: string;
  onOpen: (id: string) => void;
  onContext: (id: string) => void;
}) {
  const [anchorId, setAnchorId] = useLifeViewState("anchor", initialAnchorId);
  const [candidateId, setCandidateId] = useLifeViewState("candidate", initialCandidateId);
  const [query, setQuery] = useLifeViewState("query", "");
  const [limit, setLimit] = useState(12);
  const [review, setReview] = useState<ContextLinkReviewSnapshot | null>(null);
  const [status, setStatus] = useState("");
  const deferred = useDeferredValue(query);
  const reduced = useReducedMotion();
  const anchor = entries.find((item) => item.id === anchorId);
  const candidate = entries.find((item) => item.id === candidateId && item.id !== anchorId);
  const suggestions = useMemo(() => anchor
    ? memoryConnections(anchor, entries, new Set(contexts.map((item) => item.id)))
    : [], [anchor, entries, contexts]);
  const reasons = useMemo(() => new Map(suggestions.map((item) => [
    item.entry.id, item.shared && item.period ? "Contexto compartilhado e período sobreposto" :
      item.shared ? "Contexto compartilhado" : "Período sobreposto",
  ])), [suggestions]);
  const results = useMemo(() => {
    const items = filterMemories(entries.filter((item) => item.id !== anchor?.id), contexts, deferred, "all", "", false);
    if (!anchor || deferred.trim()) return items;
    const ids = new Set(suggestions.map((item) => item.entry.id));
    return [...suggestions.map((item) => item.entry), ...items.filter((item) => !ids.has(item.id))];
  }, [anchor, entries, contexts, deferred, suggestions]);

  function choose(id: string) {
    if (anchor) setCandidateId(id);
    else { setAnchorId(id); setCandidateId(""); }
    setQuery("");
    setLimit(12);
    setStatus("");
  }
  function reset() {
    setAnchorId(""); setCandidateId(""); setQuery(""); setLimit(12); setStatus("");
  }
  function saved() {
    setStatus(review?.action === "add" ? "Contexto adicionado à fonte B." : "Contexto retirado da fonte B.");
    setReview(null);
  }

  return (
    <section className="min-w-0 space-y-5">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl leading-tight tracking-tight">Central de pistas</h1>
        <p className="text-sm text-muted-foreground">Investigue registros guardados neste dispositivo. Datas e contextos sugerem pistas, não confirmam uma história.</p>
      </header>
      {anchor && <div className="space-y-2 rounded-2xl border border-primary/30 bg-card p-3">
        <p className="text-xs font-medium text-primary">A · lembrança de referência</p>
        <p className="line-clamp-3 break-words font-serif text-xl">{memoryTitle(anchor)}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={reset}>Trocar referência</Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => onOpen(anchor.id)}>Abrir fonte A</Button>
        </div>
      </div>}
      {((anchorId && !anchor) || (candidateId && !candidate)) && <p role="status" className="text-sm text-muted-foreground">Uma fonte selecionada não está mais disponível. Escolha outra.</p>}
      {!candidate || !anchor ? <>
        <div className="space-y-2">
          <h2 className="font-serif text-xl">{anchor ? "Escolher lembrança para comparar" : "Escolher uma lembrança de referência"}</h2>
          <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card px-3">
            <Search aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <input value={query} type="search" aria-label="Buscar pistas nos registros locais" placeholder="Buscar texto, data ou contexto" onChange={(event) => { setQuery(event.target.value); setLimit(12); }} className="min-w-0 flex-1 bg-transparent text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </label>
          {anchor && !query.trim() && <p className="text-xs text-muted-foreground">{suggestions.length ? "Pistas por contexto ou período aparecem primeiro." : "Nenhuma pista automática nos registros atuais. Você ainda pode comparar manualmente."}</p>}
        </div>
        <div className="space-y-2" aria-busy={query !== deferred}>
          {results.slice(0, limit).map((entry) => <MemoryChoice key={entry.id} entry={entry} reason={reasons.get(entry.id)} onSelect={() => choose(entry.id)} />)}
          {!results.length && <p role="status" className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{query.trim() ? "Nenhum registro corresponde à busca." : anchor ? "Guarde outra lembrança para comparar." : "Ainda não há lembranças guardadas."}</p>}
          {results.length > limit && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setLimit((value) => value + 12)}>Mostrar mais lembranças</Button>}
        </div>
      </> : <motion.div key={anchor.id + ":" + candidate.id} initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-serif text-xl"><GitCompare aria-hidden="true" className="size-5 text-primary" /> Comparar fontes</h2>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => { setCandidateId(""); setStatus(""); }}>Trocar B</Button>
        </div>
        {status && <p role="status" className="rounded-xl border border-border bg-card p-3 text-sm">{status}</p>}
        <InvestigationConnections source={anchor} target={candidate} contexts={contexts} onContext={onContext} onReview={(snapshot) => { setStatus(""); setReview(snapshot); }} />
        <h2 className="font-serif text-xl">Evidências locais</h2>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <EvidenceRecord key={anchor.id} entry={anchor} label="Fonte A" onOpen={onOpen} />
          <EvidenceRecord key={candidate.id} entry={candidate} label="Fonte B" onOpen={onOpen} />
        </div>
      </motion.div>}
      {review && <ContextLinkReview review={review} onClose={() => setReview(null)} onSaved={saved} />}
    </section>
  );
}
