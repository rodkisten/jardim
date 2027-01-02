import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Plus, Search, Settings2, ImagePlus, Network } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB, saveEntry, type LifeEntry } from "./store";
import type { LifeTemporal } from "./temporal";
import { EntryList } from "./EntryList";
import { LifeSearchExperience } from "./LifeSearchExperience";
import { useSemanticMaintenance } from "./intelligence/use-semantic-maintenance";
import { EventEditor } from "./EventEditor";
import { SeedComposer } from "./SeedComposer";
import { ContextDetail } from "./ContextDetail";
import { ContextLibrary } from "./ContextLibrary";
import { MemoryAlbum } from "./MemoryAlbum";
import { MemoryNavigation, type MemoryView } from "./MemoryNavigation";
import { MemoryDetail } from "./MemoryDetail";
import { LifeRecoveryPanel } from "./LifeRecoveryPanel";
import { hasUpdateBlockers } from "../../utils/update-guard";
import { StorageDiagnostic } from "./StorageDiagnostic";
import { LifeGeoImport } from "./ingest/LifeGeoImport";
import { useLifeAutoSync } from "./life-auto-sync";
import { LifeSyncControl } from "./LifeSyncControl";
import { LifeDemoSeedPanel } from "./LifeDemoSeedPanel";
import { LifeBulkOcr } from "./LifeBulkOcr";
import { LifeViewState } from "./life-view-state";
import { LifeReadError } from "./LifeReadState";
import { LifeInvestigation } from "./LifeInvestigation";
import { LifeRetrospective } from "./LifeRetrospective";
import { liquidGlassSurface } from "../../app/liquid-glass";

type Screen = { kind: "home" } | { kind: "capture"; contextId?: string } | { kind: "detail"; id: string; autoOpenCapture?: boolean } | { kind: "context"; id: string } |
  { kind: "edit"; entry: LifeEntry } | { kind: "settings" } | { kind: "search" } | { kind: "investigate"; anchorId?: string; candidateId?: string };

export function LifeWorkspace() {
  useLifeAutoSync();
  const [readAttempt, setReadAttempt] = useState(0);
  const records = useLiveQuery(async () => {
    try {
      const db = lifeDB();
      const [entries, contexts] = await Promise.all([db.entries.toArray(), db.contexts.toArray()]);
      return { ok: true as const, entries, contexts };
    } catch { return { ok: false as const }; }
  }, [readAttempt]);
  const entries = records?.ok ? records.entries : undefined;
  const contexts = records?.ok ? records.contexts : undefined;
  useSemanticMaintenance(entries, contexts);
  const [screens, setScreens] = useState<Screen[]>([{ kind: "home" }]);
  const screen = screens[screens.length - 1]!;
  const root = useRef<HTMLElement>(null);
  const navigated = useRef(false);
  const lastScreen = useRef(screen);
  const cache = useRef(new Map<string, unknown>());
  const positions = useRef(new WeakMap<Screen, { y: number; view: MemoryView }>());

  // View information lives only for this mounted workspace, not in URLs or storage.

  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const creating = useRef(false);
  const [view, setView] = useState<MemoryView>("timeline");
  const reduced = useReducedMotion();
  const scope = screen.kind === "home" ? "home:" + view :
    screen.kind === "context" || screen.kind === "detail" ? screen.kind + ":" + screen.id :
    screen.kind === "investigate" ? "investigate:" + (screen.anchorId ?? "") + ":" + (screen.candidateId ?? "") : screen.kind;
  const viewScope = useMemo(() => ({ key: scope, cache: cache.current }), [scope]);
  const savedView = screen.kind === "home" ? view : undefined;

  useEffect(() => {
    if (!navigated.current) {
      navigated.current = true;
      return;
    }
    const node = root.current;
    if (!node) return;
    const changedScreen = lastScreen.current !== screen;
    lastScreen.current = screen;
    if (changedScreen && screen.kind !== "edit") node.focus({ preventScroll: true });
    const position = positions.current.get(screen);
    if (!position || (savedView && position.view !== savedView)) {
      node.scrollIntoView({ block: "start", behavior: "auto" });
      return;
    }

    // A gallery may need time for its local query before the old offset exists.
    let observer: ResizeObserver | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame: number | undefined;
    const stop = () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      observer?.disconnect();
      if (timer !== undefined) clearTimeout(timer);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
    const restore = () => {
      window.scrollTo({ top: position.y, behavior: "auto" });
      if (Math.abs(window.scrollY - position.y) < 3) stop();
    };
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(restore);
      observer.observe(node);
    }
    timer = setTimeout(stop, 900);
    window.addEventListener("pointerdown", stop, { passive: true });
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    frame = requestAnimationFrame(restore);
    return stop;
  }, [screen, savedView]);

  function rememberPosition() {
    positions.current.set(screen, { y: window.scrollY, view });
  }

  const parent = screens[screens.length - 2];
  const backLabel = parent?.kind === "context" ? "Contexto" :
    parent?.kind === "search" ? "Busca" :
    parent?.kind === "investigate" ? "Pistas" :
    parent?.kind === "detail" ? "Lembrança" :
    parent?.kind === "home" ? ({ timeline: "Timeline", inbox: "Sementes", context: "Contextos", album: "Acervo", epochs: "Épocas" })[view] : "Voltar";
  function navigationBlocked() {
    if (screen.kind !== "detail" || !hasUpdateBlockers()) return false;
    setMessage("Finalize a gravação ou captura antes de sair.");
    return true;
  }
  const push = (next: Screen) => { if (creating.current || navigationBlocked()) return; rememberPosition(); setMessage(""); setScreens((previous) => [...previous, next]); };
  const back = () => { if (creating.current || navigationBlocked()) return; setMessage(""); setScreens((previous) => previous.length > 1 ? previous.slice(0, -1) : previous); };
  const replace = (next: Screen) => setScreens((previous) => [...previous.slice(0, -1), next]);
  const capture = () => { if (records?.ok === true) push({ kind: "capture" }); };
  const openMemory = (id: string) => push({ kind: "detail", id });
  const openInvestigation = (anchorId?: string, candidateId?: string) => push({ kind: "investigate", anchorId, candidateId });
  const openContext = (id: string) => push({ kind: "context", id });
  const openSemanticSearch = () => push({ kind: "search" });

  async function addSeed(original: string, withMedia: boolean, temporal: LifeTemporal) {
    if (creating.current || records?.ok !== true) return;
    creating.current = true;
    setBusy(true);
    setMessage("");
    try {
      const now = Date.now();
      const entry: LifeEntry = {
        id: crypto.randomUUID(), kind: "seed", original, title: "", narrative: "",
        temporal, createdAt: now, updatedAt: now,
        contextIds: screen.kind === "capture" && screen.contextId ? [screen.contextId] : [],
      };
      await saveEntry(entry);
      setMessage("Lembrança guardada neste dispositivo.");
      if (screen.kind === "home" || (screen.kind === "capture" && !screen.contextId)) setView("inbox");
      if (withMedia) {
        const next = { kind: "detail", id: entry.id, autoOpenCapture: true } as const;
        if (screen.kind === "capture") replace(next);
        else { rememberPosition(); setScreens((previous) => [...previous, next]); }
      } else setScreens((previous) => previous.slice(0, -1));
    } catch {
      setMessage(screen.kind === "capture" ? "Não foi possível guardar. Seu texto continua aqui." : "Não foi possível criar a lembrança multimídia.");
    } finally { creating.current = false; setBusy(false); }
  }

  const selected = screen.kind === "detail" ? entries?.find((entry) => entry.id === screen.id) : undefined;
  const selectedContext = screen.kind === "context" ? contexts?.find((item) => item.id === screen.id) : undefined;
  const events = useMemo(() => entries?.filter((entry) => entry.kind === "event"), [entries]);
  const seeds = useMemo(() => entries?.filter((entry) => entry.kind === "seed"), [entries]);
  return (
    <LifeViewState.Provider value={viewScope}>
    <section ref={root} tabIndex={-1} aria-label="Minha história" className="outline-none mx-auto min-w-0 max-w-2xl scroll-mt-4 space-y-4 pb-4 pt-2" data-ph-no-capture>
      {records?.ok === false && <LifeReadError label="O armazenamento local não pôde ser lido." onRetry={() => setReadAttempt((value) => value + 1)} />}
      {message && <p role="status" className="rounded-xl border border-border/70 bg-card p-3 text-sm">{message}</p>}
      {screen.kind === "home" && <>
        <header className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h1 className="font-serif text-3xl leading-tight tracking-tight sm:text-4xl">Minha história</h1>
              
            </div>
            <div className="flex shrink-0 gap-1"><Button variant="ghost" size="icon" className={liquidGlassSurface + " size-11 shrink-0"} aria-label="Buscar em toda a história" onClick={() => push({ kind: "search" })}><Search className="size-5" /></Button>
            <Button variant="ghost" size="icon" aria-label="Privacidade e recuperação" title="Privacidade e recuperação"
              className={liquidGlassSurface + " size-11 shrink-0"}
              onClick={() => push({ kind: "settings" })}><Settings2 className="size-5" /></Button></div>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Button className="min-h-12 rounded-xl justify-center gap-2" disabled={busy || records?.ok !== true} onClick={capture}><Plus className="size-5" /> Nova lembrança</Button>
            <Button variant="outline" className="min-h-12 rounded-xl" disabled={busy || records?.ok !== true} onClick={() => void addSeed("Lembrança multimídia", true, { precision: "unknown", value: "", end: "", approximate: false })}><ImagePlus className="size-5" /> Mídia</Button>
          </div>
          <MemoryNavigation view={view} onChange={setView} pending={seeds?.length} />
          <LifeSyncControl compact />
          <div className="flex items-center justify-between gap-2"><p className="text-xs text-muted-foreground">Experimental · use dados fictícios até validar a proteção</p><Button variant="outline" className="min-h-11 shrink-0" onClick={() => openInvestigation()}><Network aria-hidden="true" className="size-4" /> Pistas</Button></div>
        </header>
        <motion.div key={view} initial={reduced ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 30 }} className="min-w-0">
          {records?.ok !== false && view === "epochs" && <LifeRetrospective entries={entries} contexts={contexts ?? []} onOpen={openMemory} onContext={(item) => openContext(item.id)} onCapture={capture} onSemanticSearch={openSemanticSearch} />}
          {records?.ok !== false && view === "album" && <MemoryAlbum onMemory={openMemory} />}
          {records?.ok !== false && view === "context" && <ContextLibrary contexts={contexts} entries={entries} onSelect={(item) => openContext(item.id)} />}
          {records?.ok !== false && (view === "timeline" || view === "inbox") && <EntryList entries={view === "timeline" ? events : seeds} contexts={contexts ?? []}
            inbox={view === "inbox"} onSelect={(entry) => openMemory(entry.id)} onCapture={capture} />}
        </motion.div>
      </>}
      {screen.kind === "capture" && <SeedComposer busy={busy} onSave={addSeed} onClose={back} contextName={contexts?.find((item) => item.id === screen.contextId)?.name} />}
      {screen.kind === "detail" && (selected ? <MemoryDetail key={selected.id} entry={selected} entries={entries ?? []} contexts={contexts ?? []} autoOpenCapture={screen.autoOpenCapture} onMemory={openMemory} onBack={back} backLabel={backLabel}
        onSemanticSearch={openSemanticSearch} onInvestigate={(id) => openInvestigation(selected.id, id)} onContext={(item) => openContext(item.id)} onEdit={() => push({ kind: "edit", entry: selected })} />
        : <div className="space-y-3"><Button variant="ghost" onClick={back}><ArrowLeft className="size-4" /> Voltar</Button><p role="status" className="text-sm text-muted-foreground">Lembrança ainda não disponível. Aguarde a leitura local.</p></div>)}
      {screen.kind === "edit" && <EventEditor key={screen.entry.id} entry={screen.entry}
        onClose={() => back()} />}
      {screen.kind === "context" && (selectedContext ? <ContextDetail key={selectedContext.id} context={selectedContext} contexts={contexts ?? []} entries={entries} onBack={back} backLabel={backLabel}
        onSemanticSearch={openSemanticSearch} onContext={(item) => openContext(item.id)} onMemory={(entry) => openMemory(entry.id)} onCapture={() => push({ kind: "capture", contextId: selectedContext.id })} /> :
        <div className="space-y-3"><Button variant="ghost" onClick={back}><ArrowLeft className="size-4" /> Voltar</Button><p role="status" className="text-sm text-muted-foreground">Contexto indisponível.</p></div>)}
      {screen.kind === "search" && <section className="space-y-4"><Button variant="ghost" className="min-h-11 -ml-2" onClick={back}><ArrowLeft className="size-4" /> Voltar</Button>{records?.ok === true && <LifeSearchExperience entries={records.entries} contexts={records.contexts} onOpen={openMemory} onCapture={capture} />}{records === undefined && <p role="status" className="text-sm text-muted-foreground">Consultando registros locais…</p>}</section>}
      {screen.kind === "investigate" && <section className="space-y-4"><Button variant="ghost" className="min-h-11 -ml-2" onClick={back}><ArrowLeft className="size-4" /> {backLabel}</Button>{records?.ok === true ? <LifeInvestigation key={scope} entries={records.entries} contexts={records.contexts} initialAnchorId={screen.anchorId} initialCandidateId={screen.candidateId} onOpen={openMemory} onContext={openContext} /> : records === undefined ? <p role="status" className="text-sm text-muted-foreground">Consultando registros locais…</p> : null}</section>}
      {screen.kind === "settings" && <section className="space-y-5">
        <Button variant="ghost" className="min-h-11 -ml-2" onClick={back}><ArrowLeft className="size-4" /> Voltar</Button>
        <h1 className="font-serif text-3xl tracking-tight">Privacidade e recuperação</h1>
        <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">Alpha local: use dados fictícios até a proteção ser validada. Ative a sincronização automática somente se autorizar o envio e a recuperação de todos os registros LIFE deste dispositivo.</p>
        <StorageDiagnostic />
        <LifeGeoImport />
        <LifeSyncControl />
        <LifeDemoSeedPanel />
        <LifeBulkOcr />
        {records?.ok === true && <LifeRecoveryPanel />}
      </section>}
    </section>
    </LifeViewState.Provider>
  );
}
