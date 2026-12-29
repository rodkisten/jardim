import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { lifeDB, saveEntry, type LifeEntry } from "./store";
import { type LifeTemporal } from "./temporal";
import { EntryList } from "./EntryList";
import { EventEditor } from "./EventEditor";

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

  async function addSeed() {
    setBusy(true);
    try {
      const now = Date.now();
      await saveEntry({
        id: crypto.randomUUID(),
        kind: "seed",
        original: "Uma viagem fictícia em 2020.",
        title: "",
        narrative: "",
        temporal: emptyDate,
        createdAt: now,
        updatedAt: now,
      });
      setMessage("Semente fictícia salva neste dispositivo.");
    } catch {
      setMessage("Não foi possível salvar a semente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4" data-ph-no-capture>
      <header className="space-y-2">
        <p className="text-xs text-primary">LIFE · v0.1.0-alpha.1</p>
        <h1 className="font-serif text-3xl">Minha história</h1>
        <p className="text-sm text-muted-foreground">
          Ambiente experimental. Use exclusivamente dados fictícios. Sem
          sincronização remota.
        </p>
      </header>
      <Button disabled={busy} onClick={() => void addSeed()}>
        Criar semente fictícia
      </Button>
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
      <EntryList
        title="Sementes"
        entries={entries?.filter((entry) => entry.kind === "seed")}
        onSelect={setSelected}
      />
      <EntryList
        title="Timeline"
        entries={entries
          ?.filter((entry) => entry.kind === "event")
          .sort((a, b) => b.temporal.value.localeCompare(a.temporal.value))}
        onSelect={setSelected}
      />
    </section>
  );
}
