import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@rodkisten/girassol/react";
import { Search, GitCompare, ChevronRight, Check, CalendarDays, NotebookPen } from "lucide-react";
import type { LifeInvestigationRecord } from "@rodkisten/jardim-contracts/life";
import { canonical } from "../../utils/cloud-sync-equality";
import { useLiveQuery } from "dexie-react-hooks";
import { syncDB } from "../../utils/cloud-sync";
import { lifeDB } from "./store";
import { syncLife } from "./life-sync";
import { initialInvestigation, saveInvestigationRecord } from "./life-investigation-record";
import { InvestigationNotebook } from "./InvestigationNotebook";
import type { LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { filterMemories, memoryDate, memoryTitle } from "./life-timeline";
import { memoryConnections } from "./life-retrospective";
import { useOfflineSearch } from "./intelligence/use-offline-search";
import { useLifeViewState } from "./life-view-state";
import { EvidenceRecord, InvestigationConnections } from "./InvestigationEvidence";
import { ContextLinkReview } from "./ContextLinkReview";
import type { ContextLinkReviewSnapshot } from "./life-investigation";
import { InvestigationFilters } from "./InvestigationFilters";
import { EvidenceChronology, EvidenceQuality, InvestigationSources } from "./InvestigationSources";
import { comparisonSourceIds, invalidInvestigationPeriod, matchesInvestigationFilters, maxComparisonSources, type InvestigationFilters as Filters } from "./life-investigation-workbench";

type InvestigationView = LifeInvestigationRecord["view"];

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
        <span className="block text-xs text-muted-foreground">{memoryDate(entry.temporal)}{entry.investigation ? " · investigação guardada" : ""}</span>
        {reason && <span className="block text-xs text-primary">{reason}</span>}
        <EvidenceQuality entry={entry} validContextIds={validContextIds} />
        {selected && <span className="block text-xs text-muted-foreground">Na investigação · comparar</span>}
      </span>
      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

interface InvestigationProps {
  entries: LifeEntry[];
  contexts: LifeContext[];
  initialAnchorId?: string;
  initialCandidateId?: string;
  onOpen: (id: string) => void;
  onContext: (id: string) => void;
}

export function LifeInvestigation(props: InvestigationProps) {
  const [anchorId, setAnchorId] = useLifeViewState("anchor", props.initialAnchorId ?? "");
  const anchor = props.entries.find((entry) => entry.id === anchorId);
  return <InvestigationWorkbench key={anchorId} {...props} anchor={anchor} anchorId={anchorId} onAnchor={setAnchorId} />;
}

function InvestigationWorkbench({ entries, contexts, initialAnchorId, initialCandidateId = "", anchor, anchorId, onAnchor, onOpen, onContext }: InvestigationProps & {
  anchor?: LifeEntry;
  anchorId: string;
  onAnchor: (id: string) => void;
}) {
  const [editor, setEditor] = useLifeViewState<{ base?: LifeInvestigationRecord; draft: LifeInvestigationRecord }>("record:" + anchorId, {
    base: anchor?.investigation,
    draft: initialInvestigation(anchor?.investigation, anchorId === initialAnchorId && initialCandidateId !== anchorId ? initialCandidateId : ""),
  });
  const { draft, base } = editor;
  const { candidateId, sourceIds: storedIds, view, query, filters } = draft;
  const savingRef = useRef(false);
  const failedCheckpoint = useRef("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const dirty = Boolean(anchor && (!base || canonical(base) !== canonical(draft)));
  const currentChanged = Boolean(anchor && canonical(anchor.investigation ?? null) !== canonical(base ?? null));
  const anchorIdentity = anchor?.id;
  const invalid = invalidInvestigationPeriod(filters);
  const draftSignature = canonical(draft);
  const checkpointNeeded = dirty && Boolean(base || draftSignature !== canonical(initialInvestigation()));
  const remoteState = useLiveQuery(async () => {
    if (!anchor) return "";
    try {
      const key = ["life_entries", anchor.id] as const;
      const pending = await lifeDB().intents.get([...key]);
      const remote = await syncDB.remote.get([...key]);
      const queue = await syncDB.outbox.where("[collection+id]").equals([...key]).toArray();
      if (queue.some((item) => item.state !== "pending")) return "Conflito de sincronização";
      if (pending || queue.length) return "Aguardando banco remoto";
      if (base && !remote?.deleted && canonical(remote?.payload?.investigation ?? null) === canonical(base)) return "Guardada no banco na última confirmação";
      return base ? "Confirmação remota pendente" : "Investigação ainda não guardada";
    } catch { return "Estado remoto indisponível"; }
  }, [anchor?.id, base]);

  function patch(change: Partial<LifeInvestigationRecord>) {
    setEditor((previous) => ({ ...previous, draft: { ...previous.draft, ...change } }));
  }
  const setView = (next: InvestigationView) => patch({ view: next });
  const setCandidateId = (next: string) => patch({ candidateId: next });
  const setStoredIds = (next: string[]) => patch({ sourceIds: next, review: "open", reviewedAt: null });
  const setQuery = (next: string) => patch({ query: next });
  const setFilters = (next: Filters) => patch({ filters: next });

  // Checkpoint substantive edits locally; an authorized foreground sync cycle
  // then delivers the same journaled entry. Explicit save also works offline.
  useEffect(() => {
    if (!anchorIdentity || !checkpointNeeded || invalid || currentChanged || savingRef.current || failedCheckpoint.current === draftSignature) return;
    const timer = window.setTimeout(() => {
      if (savingRef.current) return;
      savingRef.current = true;
      setSaving(true);
      void saveInvestigationRecord(anchorIdentity, base, {
        ...draft, candidateId: draft.sourceIds.includes(draft.candidateId) ? draft.candidateId : "",
      }).then((record) => {
        setEditor((latest) => ({
          base: record,
          draft: canonical(latest.draft) === draftSignature ? record : { ...latest.draft, updatedAt: record.updatedAt },
        }));
        setSaveMessage("Rascunho guardado. A confirmação remota depende da sincronização LIFE.");
      }).catch(() => {
        failedCheckpoint.current = draftSignature;
        setSaveMessage("Não foi possível guardar o rascunho. Use Guardar e sincronizar para tentar novamente.");
      }).finally(() => {
        savingRef.current = false;
        setSaving(false);
      });
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [anchorIdentity, checkpointNeeded, invalid, currentChanged, draftSignature, draft, base, setEditor]);

  async function persist() {
    if (!anchor || savingRef.current || currentChanged) return;
    savingRef.current = true;
    setSaving(true);
    setSaveMessage("");
    try {
      if (dirty || !base) {
        const record = await saveInvestigationRecord(anchor.id, base, { ...draft, candidateId: draft.sourceIds.includes(draft.candidateId) ? draft.candidateId : "" });
        setEditor((latest) => ({ base: record, draft: canonical(latest.draft) === draftSignature ? record : { ...latest.draft, updatedAt: record.updatedAt } }));
      }
      try {
        const result = await syncLife();
        setSaveMessage(result.pending || result.conflicts || result.incomplete || result.unavailable
          ? "Investigação guardada. A fila remota ainda exige atenção."
          : "Sincronização LIFE concluída. Confira a confirmação do registro.");
      } catch {
        setSaveMessage("Investigação guardada neste dispositivo. Banco remoto indisponível; tente sincronizar novamente.");
      }
    } catch {
      failedCheckpoint.current = draftSignature;
      setSaveMessage("Não foi possível guardar a investigação. Rascunho mantido; revise a versão ou o tamanho do registro.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const [limit, setLimit] = useState(12);
  const [review, setReview] = useState<ContextLinkReviewSnapshot | null>(null);
  const [status, setStatus] = useState("");
  const deferred = useDeferredValue(query);
  const reduced = useReducedMotion();

  const entryMap = useMemo(() => new Map(entries.map((item) => [item.id, item])), [entries]);
  const availableIds = useMemo(() => new Set(entryMap.keys()), [entryMap]);
  const validContextIds = useMemo(() => new Set(contexts.map((item) => item.id)), [contexts]);
  const sourceIds = useMemo(() => anchor ? comparisonSourceIds(storedIds, anchor.id, availableIds) : [], [anchor, storedIds, availableIds]);
  const sources = sourceIds.flatMap((id) => {
    const entry = entryMap.get(id);
    return entry ? [entry] : [];
  });
  const candidate = sources.find((item) => item.id === candidateId) ?? sources[0];
  const activeView = !anchor || (view === "compare" && !candidate) ? "clues" : view;
  const suggestions = useMemo(() => anchor ? memoryConnections(anchor, entries, validContextIds) : [], [anchor, entries, validContextIds]);
  const clues = useMemo(() => new Map(suggestions.map((item) => [item.entry.id, item])), [suggestions]);

  const searchResult = useOfflineSearch(entries, contexts, deferred, anchor?.id);
  const hits = searchResult?.hits;
  const evidence = useMemo(() => new Map(hits?.map((hit) => [hit.entryId, hit.evidence[0]])), [hits]);
  const results = useMemo(() => {
    if (activeView !== "clues") return [];
    // No relationship filter is applied before a reference is selected.
    const current: Filters = anchor ? filters : { ...filters, relation: "all" };
    const matching = filterMemories(entries.filter((entry) => entry.id !== anchor?.id &&
      matchesInvestigationFilters(entry, current, clues.get(entry.id))), contexts, "", "all", "", false);
    if (deferred.trim()) {
      const eligible = new Map(matching.map((item) => [item.id, item]));
      return (hits ?? []).flatMap((hit) => {
        const entry = eligible.get(hit.entryId);
        return entry ? [entry] : [];
      });
    }
    if (!anchor) return matching;
    const order = new Map(suggestions.map((item, index) => [item.entry.id, index]));
    return matching.sort((a, b) => (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER));
  }, [activeView, anchor, entries, contexts, deferred, filters, clues, suggestions, hits]);

  function activate(id: string) {
    setCandidateId(id);
    setView("compare");
    setStatus("");
  }

  function choose(id: string) {
    if (!anchor) {
      onAnchor(id);
      return;
    }
    if (!sourceIds.includes(id)) {
      if (storedIds.length >= maxComparisonSources) return;
      setStoredIds([...storedIds, id]);
    }
    activate(id);
  }

  function remove(id: string) {
    const next = storedIds.filter((item) => item !== id);
    setStoredIds(next);
    if (candidate?.id === id) setCandidateId(next[0] ?? "");
    if (!next.length && view === "compare") setView("clues");
    setStatus("");
  }

  function reset() {
    onAnchor("");
  }

  function saved() {
    setStatus(review?.action === "add" ? "Contexto adicionado à fonte B." : "Contexto retirado da fonte B.");
    setReview(null);
  }

  const missingSources = Boolean((anchorId && !anchor) || (anchor && sourceIds.length < storedIds.length));
  return (
    <section className="min-w-0 space-y-5">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl leading-tight tracking-tight">Central de pistas</h1>
        <p className="text-sm text-muted-foreground">Investigue registros locais. Contextos e períodos sugerem pistas; não confirmam uma história.</p>
      </header>
      {missingSources && <p role="status" className="rounded-xl border border-border p-3 text-sm text-muted-foreground">Uma fonte selecionada não está disponível nos registros atuais. Escolha outra ou reinicie a investigação.</p>}
      {anchor && <>
        <section className="space-y-2 rounded-2xl border border-primary/30 bg-card p-3">
          <p role="status" className="text-xs text-muted-foreground">{dirty ? "Alterações ainda não guardadas · " : ""}{remoteState || "Consultando confirmação remota…"}</p>
          <Button type="button" className="min-h-12 w-full" disabled={saving || currentChanged || invalid} onClick={() => void persist()}>{saving ? "Guardando e sincronizando…" : "Guardar e sincronizar LIFE"}</Button>
          <p className="text-xs text-muted-foreground">Envia e recupera todos os registros LIFE e mídias autorizados neste dispositivo, pela sincronização existente.</p>
          {saveMessage && <p role="status" className="text-sm text-muted-foreground">{saveMessage}</p>}
          {currentChanged && <div className="space-y-2"><p role="alert" className="text-sm">A investigação guardada mudou. O rascunho não será sobrescrito automaticamente.</p><Button type="button" variant="outline" className="min-h-11 w-full" disabled={saving} onClick={() => { setEditor({ base: anchor.investigation, draft: initialInvestigation(anchor.investigation) }); setSaveMessage(""); }}>Descartar rascunho e abrir versão atual</Button></div>}
        </section>
        <fieldset disabled={saving} className="min-w-0 space-y-4">
        {storedIds.length > sourceIds.length && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => { setStoredIds(sourceIds); if (!sourceIds.includes(candidateId)) setCandidateId(""); }}>Retirar fontes indisponíveis da seleção</Button>}
        <InvestigationSources anchor={anchor} sources={sources} activeId={candidate?.id} onOpen={onOpen} onSelect={activate} onRemove={remove} onAdd={() => setView("clues")} />
        <div className="grid grid-cols-4 gap-1 rounded-2xl border border-border/60 bg-card p-1" role="group" aria-label="Visualização da investigação">
          {([
            ["clues", "Pistas", Search],
            ["compare", "Comparar", GitCompare],
            ["chronology", "Cronologia", CalendarDays],
            ["notebook", "Caderno", NotebookPen],
          ] as const).map(([key, label, Icon]) => (
            <Button type="button" key={key} aria-pressed={activeView === key} variant={activeView === key ? "default" : "ghost"} disabled={key === "compare" && !candidate}
              className="min-h-12 min-w-0 flex-col gap-1 px-1 py-2 text-xs" onClick={() => setView(key)}>
              <Icon aria-hidden="true" className="size-4" />{label}
            </Button>
          ))}
        </div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={reset}>Trocar referência</Button>
        </fieldset>
      </>}
      {activeView === "clues" && <section className="min-w-0 space-y-3">
        <h2 className="font-serif text-xl">{anchor ? "Buscar fontes" : "Escolher uma lembrança de referência"}</h2>
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card px-3">
          <Search aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <input value={query} type="search" maxLength={300} disabled={saving} aria-label="Buscar pistas nos registros locais" placeholder="Buscar texto, data ou contexto" onChange={(event) => { setQuery(event.target.value); setLimit(12); }} className="min-w-0 flex-1 bg-transparent text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </label>
        <InvestigationFilters value={filters} contexts={contexts} hasAnchor={Boolean(anchor)} onChange={(next) => { setFilters(next); setLimit(12); }} />
        {!invalid && <p role="status" className="text-xs text-muted-foreground">{hits?.length === 10000 ? "Até " : ""}{results.length} {results.length === 1 ? "registro encontrado" : "registros encontrados"}{anchor && !query.trim() && suggestions.length > 0 ? " · pistas locais primeiro" : ""}</p>}
        <div className="space-y-2" aria-busy={query !== deferred || Boolean(deferred.trim() && !hits)}>
          {results.slice(0, limit).map((entry) => {
            const clue = clues.get(entry.id);
            const selected = sourceIds.includes(entry.id);
            const reason = clue?.shared && clue.period ? "Contexto compartilhado e período sobreposto" : clue?.shared ? "Contexto compartilhado" : clue?.period ? "Período sobreposto" : anchor ? "Sem pista por estes critérios" : undefined;
            return <MemoryChoice key={entry.id} entry={entry} reason={evidence.get(entry.id) ? "Trecho local: " + evidence.get(entry.id)?.text : reason} selected={selected} disabled={saving || (storedIds.length >= maxComparisonSources && !selected)} validContextIds={validContextIds} onSelect={() => choose(entry.id)} />;
          })}
          {searchResult?.failed && <p role="alert" className="text-sm text-muted-foreground">Não foi possível atualizar o índice local. Limpe a busca e tente novamente.</p>}
          {!invalid && deferred.trim() && !hits && <p role="status" className="text-sm text-muted-foreground">Atualizando busca local…</p>}
          {!invalid && (!deferred.trim() || hits) && !searchResult?.failed && !results.length && <p role="status" className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{entries.length ? "Nenhum registro encontrado com esta seleção. Altere a busca ou os filtros." : "Ainda não há lembranças guardadas."}</p>}
          {results.length > limit && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setLimit((value) => value + 12)}>Mostrar mais lembranças</Button>}
        </div>
      </section>}
      {activeView === "notebook" && anchor && <fieldset disabled={saving} className="min-w-0"><InvestigationNotebook anchor={anchor} sources={sources} suggestions={suggestions} contexts={contexts} validContextIds={validContextIds} draft={draft} onChange={patch} onSelect={choose} onOpen={onOpen} /></fieldset>}
      {activeView === "chronology" && anchor && <EvidenceChronology anchor={anchor} sources={sources} validContextIds={validContextIds} onOpen={onOpen} onCompare={activate} />}
      {activeView === "compare" && anchor && candidate && <motion.div key={anchor.id + ":" + candidate.id} initial={reduced ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.2 }} className="min-w-0 space-y-4">
        <h2 className="flex items-center gap-2 font-serif text-xl"><GitCompare aria-hidden="true" className="size-5 text-primary" /> Comparar fontes A e B</h2>
        {status && <p role="status" className="rounded-xl border border-border bg-card p-3 text-sm">{status}</p>}
        <InvestigationConnections source={anchor} target={candidate} contexts={contexts} onContext={onContext} onReview={(snapshot) => { if (!saving) { setStatus(""); setReview(snapshot); } }} />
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
