import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Plus, Settings2 } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB, saveEntry, type LifeEntry } from "./store";
import type { LifeTemporal } from "./temporal";
import { EntryList } from "./EntryList";
import { EventEditor } from "./EventEditor";
import { SeedComposer } from "./SeedComposer";
import { ContextDetail } from "./ContextDetail";
import { ContextLibrary } from "./ContextLibrary";
import { MemoryAlbum } from "./MemoryAlbum";
import { MemoryNavigation, type MemoryView } from "./MemoryNavigation";
import { MemoryDetail } from "./MemoryDetail";
import { LifeRecoveryPanel } from "./LifeRecoveryPanel";
import { LifeSyncControl } from "./LifeSyncControl";

const emptyDate: LifeTemporal = { precision: "unknown", value: "", end: "", approximate: false };
type Screen = { kind: "home" } | { kind: "capture"; contextId?: string } | { kind: "detail"; id: string } | { kind: "context"; id: string } |
  { kind: "edit"; entry: LifeEntry } | { kind: "settings" };

export function LifeWorkspace() {
  const entries = useLiveQuery(() => lifeDB().entries.toArray());
  const contexts = useLiveQuery(() => lifeDB().contexts.toArray());
  const [screens, setScreens] = useState<Screen[]>([{ kind: "home" }]);
  const screen = screens[screens.length - 1]!;
  const root = useRef<HTMLElement>(null);
  const navigated = useRef(false);
  useEffect(() => {
    if (navigated.current) root.current?.scrollIntoView({ block: "start" });
    navigated.current = true;
  }, [screens]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<MemoryView>("timeline");
  const reduced = useReducedMotion();
  const push = (next: Screen) => { setMessage(""); setScreens((previous) => [...previous, next]); };
  const back = () => { setMessage(""); setScreens((previous) => previous.length > 1 ? previous.slice(0, -1) : previous); };
  const replace = (next: Screen) => setScreens((previous) => [...previous.slice(0, -1), next]);
  const capture = () => push({ kind: "capture" });
  const openMemory = (id: string) => push({ kind: "detail", id });
  const openContext = (id: string) => push({ kind: "context", id });

  async function addSeed(original: string, withMedia: boolean) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const now = Date.now();
      const entry: LifeEntry = {
        id: crypto.randomUUID(), kind: "seed", original, title: "", narrative: "",
        temporal: emptyDate, createdAt: now, updatedAt: now,
        contextIds: screen.kind === "capture" && screen.contextId ? [screen.contextId] : [],
      };
      await saveEntry(entry);
      setMessage("Lembrança guardada neste dispositivo.");
      if (screen.kind === "capture" && !screen.contextId) setView("inbox");
      if (withMedia) replace({ kind: "detail", id: entry.id });
      else setScreens((previous) => previous.slice(0, -1));
    } catch {
      setMessage("Não foi possível guardar. Seu texto continua aqui.");
    } finally { setBusy(false); }
  }

  const selected = screen.kind === "detail" ? entries?.find((entry) => entry.id === screen.id) : undefined;
  const selectedContext = screen.kind === "context" ? contexts?.find((item) => item.id === screen.id) : undefined;
  const events = entries?.filter((entry) => entry.kind === "event");
  const seeds = entries?.filter((entry) => entry.kind === "seed");
  return (
    <section ref={root} className="mx-auto min-w-0 max-w-2xl scroll-mt-4 space-y-5 pb-5 pt-3" data-ph-no-capture>
      {message && <p role="status" className="rounded-xl border border-border/70 bg-card p-3 text-sm">{message}</p>}
      {screen.kind === "home" && <>
        <header className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h1 className="font-serif text-4xl leading-tight tracking-tight sm:text-5xl">Minha história</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">Guarde o que você viveu, do jeito que lembra.</p>
            </div>
            <Button variant="ghost" size="icon" aria-label="Privacidade e recuperação" title="Privacidade e recuperação"
              className="size-11 shrink-0 rounded-full border border-border/70 bg-card/70 backdrop-blur-md"
              onClick={() => push({ kind: "settings" })}><Settings2 className="size-5" /></Button>
          </div>
          <Button className="min-h-12 w-full rounded-2xl justify-center gap-2" onClick={capture}>
            <Plus className="size-5" /> Nova lembrança
          </Button>
          <MemoryNavigation view={view} onChange={setView} />
          <p className="text-xs text-muted-foreground">Alpha local · use dados fictícios até a proteção ser validada.</p>
        </header>
        <motion.div key={view} initial={reduced ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 30 }} className="min-w-0">
          {view === "album" && <MemoryAlbum onMemory={openMemory} />}
          {view === "context" && <ContextLibrary contexts={contexts} entries={entries} onSelect={(item) => openContext(item.id)} />}
          {(view === "timeline" || view === "inbox") && <EntryList entries={view === "timeline" ? events : seeds} contexts={contexts ?? []}
            inbox={view === "inbox"} onSelect={(entry) => openMemory(entry.id)} onCapture={capture} />}
        </motion.div>
      </>}
      {screen.kind === "capture" && <SeedComposer busy={busy} onSave={addSeed} onClose={back} contextName={contexts?.find((item) => item.id === screen.contextId)?.name} />}
      {screen.kind === "detail" && (selected ? <MemoryDetail entry={selected} onBack={back}
        onContext={(item) => openContext(item.id)} onEdit={() => push({ kind: "edit", entry: selected })} />
        : <div className="space-y-3"><Button variant="ghost" onClick={back}><ArrowLeft className="size-4" /> Voltar</Button><p role="status" className="text-sm text-muted-foreground">Lembrança ainda não disponível. Aguarde a leitura local.</p></div>)}
      {screen.kind === "edit" && <EventEditor key={screen.entry.id} entry={screen.entry}
        onClose={() => back()} />}
      {screen.kind === "context" && (selectedContext ? <ContextDetail key={selectedContext.id} context={selectedContext} contexts={contexts ?? []} entries={entries} onBack={back}
        onContext={(item) => openContext(item.id)} onMemory={(entry) => openMemory(entry.id)} onCapture={() => push({ kind: "capture", contextId: selectedContext.id })} /> :
        <div className="space-y-3"><Button variant="ghost" onClick={back}><ArrowLeft className="size-4" /> Voltar</Button><p role="status" className="text-sm text-muted-foreground">Contexto indisponível.</p></div>)}
      {screen.kind === "settings" && <section className="space-y-5">
        <Button variant="ghost" className="min-h-11 -ml-2" onClick={back}><ArrowLeft className="size-4" /> Voltar</Button>
        <h1 className="font-serif text-3xl tracking-tight">Privacidade e recuperação</h1>
        <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">Alpha local: use dados fictícios até a proteção ser validada. A sincronização para a nuvem continua manual.</p>
        <LifeSyncControl />
        <LifeRecoveryPanel />
      </section>}
    </section>
  );
}
