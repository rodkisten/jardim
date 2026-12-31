import { useDeferredValue, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@rodkisten/girassol/react";
import { Search, GitCompare, ChevronRight, Check, CalendarDays } from "lucide-react";
import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { filterMemories, memoryDate, memoryTitle } from "./life-timeline";
import { memoryConnections } from "./life-retrospective";
import { useLifeViewState } from "./life-view-state";
import { EvidenceRecord, InvestigationConnections } from "./InvestigationEvidence";
import { ContextLinkReview } from "./ContextLinkReview";
import type { ContextLinkReviewSnapshot } from "./life-investigation";
import { InvestigationFilters } from "./InvestigationFilters";
import { EvidenceChronology, EvidenceQuality, InvestigationSources } from "./InvestigationSources";
import { comparisonSourceIds, defaultInvestigationFilters, invalidInvestigationPeriod, matchesInvestigationFilters, maxComparisonSources, type InvestigationFilters as Filters } from "./life-investigation-workbench";

type InvestigationView = "clues" | "compare" | "chronology";

function MemoryChoice({ entry, reason, selected, disabled, validContextIds, onSelect }: {
  entry: LifeEntry;
  reason?: string;
  selected: boolean;
  disabled: boolean;
  validContextIds: ReadonlySet<string>;
  onSelect: () => void;
}) {
  const Icon = selected ? Check : ChevronRight;
  return (
    <button type="button" disabled={disabled} onClick={onSelect} className="flex min-h-14 w-full min-w-0 items-center gap-2 rounded-xl border border-border/70 bg-card p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
      <span className="block min-w-0 flex-1 space-y-1">
        <span className="block line-clamp-2 break-words text-sm font-medium">{memoryTitle(entry)}</span>
        <span className="block text-xs text-muted-foreground">{memoryDate(entry.temporal)}</span>
        {reason && <span className="block text-xs text-primary">{reason}</span>}
        <EvidenceQuality entry={entry} validContextIds={validContextIds} />
        {selected && <span className="block text-xs text-muted-foreground">Na investigação · comparar</span>}
      </span>
      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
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
  const [storedIds, setStoredIds] = useLifeViewState<string[]>("sources", initialCandidateId ? [initialCandidateId] : []);
  const [view, setView] = useLifeViewState<InvestigationView>("investigation-view", initialCandidateId ? "compare" : "clues");
  const [query, setQuery] = useLifeViewState("query", "");
  const [filters, setFilters] = useLifeViewState<Filters>("filters", defaultInvestigationFilters);
  const [limit, setLimit] = useState(12);
  const [review, setReview] = useState<ContextLinkReviewSnapshot | null>(null);
  const [status, setStatus] = useState("");
  const deferred = useDeferredValue(query);
  const reduced = useReducedMotion();

  const entryMap = useMemo(() => new Map(entries.map((item) => [item.id, item])), [entries]);
  const availableIds = useMemo(() => new Set(entryMap.keys()), [entryMap]);
  const validContextIds = useMemo(() => new Set(contexts.map((item) => item.id)), [contexts]);
  const anchor = entryMap.get(anchorId);
  const sourceIds = useMemo(() => anchor ? comparisonSourceIds(storedIds, anchor.id, availableIds) : [], [anchor, storedIds, availableIds]);
  const sources = sourceIds.flatMap((id) => {
    const entry = entryMap.get(id);
    return entry ? [entry] : [];
  });
  const candidate = sources.find((item) => item.id === candidateId) ?? sources[0];
  const activeView = !anchor || (view === "compare" && !candidate) ? "clues" : view;
  const suggestions = useMemo(() => anchor ? memoryConnections(anchor, entries, validContextIds) : [], [anchor, entries, validContextIds]);
  const clues = useMemo(() => new Map(suggestions.map((item) => [item.entry.id, item])), [suggestions]);

  const results = useMemo(() => {
    if (activeView !== "clues") return [];
    // No relationship filter is applied before a reference is selected.
    const current: Filters = anchor ? filters : { ...filters, relation: "all" };
    const matching = filterMemories(entries.filter((entry) => entry.id !== anchor?.id &&
      matchesInvestigationFilters(entry, current, clues.get(entry.id))), contexts, deferred, "all", "", false);
    if (!anchor || deferred.trim()) return matching;
    const order = new Map(suggestions.map((item, index) => [item.entry.id, index]));
    return matching.sort((a, b) => (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER));
  }, [activeView, anchor, entries, contexts, deferred, filters, clues, suggestions]);

  function activate(id: string) {
    setCandidateId(id);
    setView("compare");
    setStatus("");
  }

  function choose(id: string) {
    if (!anchor) {
      setAnchorId(id);
      setStoredIds([]);
      setCandidateId("");
      setQuery("");
      setFilters(defaultInvestigationFilters);
      setLimit(12);
      setView("clues");
      setStatus("");
      return;
    }
    if (!sourceIds.includes(id)) {
      if (sourceIds.length >= maxComparisonSources) return;
      setStoredIds([...sourceIds, id]);
    }
    activate(id);
  }

  function remove(id: string) {
    const next = sourceIds.filter((item) => item !== id);
    setStoredIds(next);
    if (candidate?.id === id) setCandidateId(next[0] ?? "");
    if (!next.length && view === "compare") setView("clues");
    setStatus("");
  }

  function reset() {
    setAnchorId("");
    setCandidateId("");
    setStoredIds([]);
    setQuery("");
    setFilters(defaultInvestigationFilters);
    setView("clues");
    setLimit(12);
    setStatus("");
  }

  function saved() {
    setStatus(review?.action === "add" ? "Contexto adicionado à fonte B." : "Contexto retirado da fonte B.");
    setReview(null);
  }

  const invalid = invalidInvestigationPeriod(filters);
  const missingSources = Boolean((anchorId && !anchor) || (anchor && sourceIds.length < storedIds.length));
  return (
    <section className="min-w-0 space-y-5">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl leading-tight tracking-tight">Central de pistas</h1>
        <p className="text-sm text-muted-foreground">Investigue registros locais. Contextos e períodos sugerem pistas; não confirmam uma história.</p>
      </header>
      {missingSources && <p role="status" className="rounded-xl border border-border p-3 text-sm text-muted-foreground">Uma fonte selecionada não está disponível nos registros atuais. Escolha outra ou reinicie a investigação.</p>}
      {anchor && <>
        <InvestigationSources anchor={anchor} sources={sources} activeId={candidate?.id} onOpen={onOpen} onSelect={activate} onRemove={remove} onAdd={() => setView("clues")} />
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-border/60 bg-card p-1" role="group" aria-label="Visualização da investigação">
          {([
            ["clues", "Pistas", Search],
            ["compare", "Comparar", GitCompare],
            ["chronology", "Cronologia", CalendarDays],
          ] as const).map(([key, label, Icon]) => (
            <Button type="button" key={key} aria-pressed={activeView === key} variant={activeView === key ? "default" : "ghost"} disabled={key === "compare" && !candidate}
              className="min-h-12 min-w-0 flex-col gap-1 px-1 py-2 text-xs" onClick={() => setView(key)}>
              <Icon aria-hidden="true" className="size-4" />{label}
            </Button>
          ))}
        </div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={reset}>Trocar referência e limpar seleção</Button>
      </>}
      {activeView === "clues" && <section className="min-w-0 space-y-3">
        <h2 className="font-serif text-xl">{anchor ? "Buscar fontes" : "Escolher uma lembrança de referência"}</h2>
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card px-3">
          <Search aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <input value={query} type="search" aria-label="Buscar pistas nos registros locais" placeholder="Buscar texto, data ou contexto" onChange={(event) => { setQuery(event.target.value); setLimit(12); }} className="min-w-0 flex-1 bg-transparent text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </label>
        <InvestigationFilters value={filters} contexts={contexts} hasAnchor={Boolean(anchor)} onChange={(next) => { setFilters(next); setLimit(12); }} />
        {!invalid && <p role="status" className="text-xs text-muted-foreground">{results.length} {results.length === 1 ? "registro encontrado" : "registros encontrados"}{anchor && !query.trim() && suggestions.length > 0 ? " · pistas locais primeiro" : ""}</p>}
        <div className="space-y-2" aria-busy={query !== deferred}>
          {results.slice(0, limit).map((entry) => {
            const clue = clues.get(entry.id);
            const selected = sourceIds.includes(entry.id);
            const reason = clue?.shared && clue.period ? "Contexto compartilhado e período sobreposto" : clue?.shared ? "Contexto compartilhado" : clue?.period ? "Período sobreposto" : anchor ? "Sem pista por estes critérios" : undefined;
            return <MemoryChoice key={entry.id} entry={entry} reason={reason} selected={selected} disabled={sourceIds.length >= maxComparisonSources && !selected} validContextIds={validContextIds} onSelect={() => choose(entry.id)} />;
          })}
          {!invalid && !results.length && <p role="status" className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{entries.length ? "Nenhum registro encontrado com esta seleção. Altere a busca ou os filtros." : "Ainda não há lembranças guardadas."}</p>}
          {results.length > limit && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setLimit((value) => value + 12)}>Mostrar mais lembranças</Button>}
        </div>
      </section>}
      {activeView === "chronology" && anchor && <EvidenceChronology anchor={anchor} sources={sources} validContextIds={validContextIds} onOpen={onOpen} onCompare={activate} />}
      {activeView === "compare" && anchor && candidate && <motion.div key={anchor.id + ":" + candidate.id} initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} className="min-w-0 space-y-4">
        <h2 className="flex items-center gap-2 font-serif text-xl"><GitCompare aria-hidden="true" className="size-5 text-primary" /> Comparar fontes A e B</h2>
        {status && <p role="status" className="rounded-xl border border-border bg-card p-3 text-sm">{status}</p>}
        <InvestigationConnections source={anchor} target={candidate} contexts={contexts} onContext={onContext} onReview={(snapshot) => { setStatus(""); setReview(snapshot); }} />
        <h2 className="font-serif text-xl">Evidências locais</h2>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <EvidenceRecord key={anchor.id} entry={anchor} label="Fonte A" validContextIds={validContextIds} onOpen={onOpen} />
          <EvidenceRecord key={candidate.id} entry={candidate} label="Fonte B" validContextIds={validContextIds} onOpen={onOpen} />
        </div>
      </motion.div>}
      {review && <ContextLinkReview review={review} onClose={() => setReview(null)} onSaved={saved} />}
    </section>
  );
}
