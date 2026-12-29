import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { lifeDB, saveEntry, type LifeEntry } from "./store";
import { type LifeTemporal } from "./temporal";
import { EntryList } from "./EntryList";
import { EventEditor } from "./EventEditor";
import { SeedComposer } from "./SeedComposer";

const emptyDate: LifeTemporal = {
  precision: "unknown",
  value: "",
  end: "",
  approximate: false,
};

export function LifeWorkspace() {
  const entries = useLiveQuery(() => lifeDB().entries.toArray());
  const [selected, setSelected] = useState<LifeEntry | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"timeline" | "inbox">("timeline");
  const [composing, setComposing] = useState(false);

  async function addSeed(original: string) {
    setBusy(true);
    try {
      const now = Date.now();
      await saveEntry({
        id: crypto.randomUUID(),
        kind: "seed",
        original,
        title: "",
        narrative: "",
        temporal: emptyDate,
        createdAt: now,
        updatedAt: now,
      });
      setMessage("Lembrança salva neste dispositivo.");
      setComposing(false);
      setView("inbox");
    } catch {
      setMessage("Não foi possível salvar a semente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6 p-4" data-ph-no-capture>
      <header className="space-y-3 border-b border-border pb-5">
        <p className="text-xs font-medium uppercase tracking-widest text-primary">
          LIFE · Meu Jardim
        </p>
        <h1 className="font-serif text-4xl tracking-tight">Minha história</h1>
        <p className="text-sm text-muted-foreground">
          Cada lembrança tem seu tempo. Comece por aquilo que você recorda.
        </p>
        <p className="text-xs text-muted-foreground">
          Alpha local: use dados fictícios até a proteção ser validada.
        </p>
      </header>
      <nav aria-label="Lembranças" className="flex flex-wrap gap-2">
        <Button
          variant={view === "timeline" ? "default" : "outline"}
          aria-pressed={view === "timeline"}
          onClick={() => setView("timeline")}
        >
          Timeline
        </Button>
        <Button
          variant={view === "inbox" ? "default" : "outline"}
          aria-pressed={view === "inbox"}
          onClick={() => setView("inbox")}
        >
          Sementes
        </Button>
        <Button onClick={() => setComposing(true)}>Nova lembrança</Button>
      </nav>
      {composing && (
        <SeedComposer
          busy={busy}
          onSave={addSeed}
          onClose={() => setComposing(false)}
        />
      )}
      <p role="status" className="text-sm">
        {message}
      </p>
      {selected && (
        <EventEditor
          key={selected.id}
          entry={selected}
          onClose={() => setSelected(null)}
        />
      )}
      {view === "inbox" ? (
        <EntryList
          title="Sementes"
          entries={entries?.filter((entry) => entry.kind === "seed")}
          onSelect={setSelected}
        />
      ) : (
        <EntryList
          title="Timeline"
          entries={entries
            ?.filter((entry) => entry.kind === "event")
            .sort((a, b) => b.temporal.value.localeCompare(a.temporal.value))}
          onSelect={setSelected}
        />
      )}
    </section>
  );
}
