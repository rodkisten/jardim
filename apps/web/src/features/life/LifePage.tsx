import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, CardContent, Input } from "@rodkisten/girassol/react";
import { useBackendCapability } from "../../backend-capability";
import { lifeDB, saveEntry, type LifeEntry } from "./store";
import {
  describeDate,
  precisionSchema,
  temporalSchema,
  type LifeTemporal,
} from "./temporal";

const emptyDate: LifeTemporal = {
  precision: "unknown",
  value: "",
  end: "",
  approximate: false,
};

export function LifePage() {
  const capability = useBackendCapability();
  if (import.meta.env.VITE_LIFE_ALPHA !== "true") {
    return <p className="p-4">LIFE ainda não está habilitado.</p>;
  }
  if (capability.isError || capability.data?.session !== "authenticated") {
    return (
      <p className="p-4">Entre no Jardim para acessar o LIFE experimental.</p>
    );
  }
  return <LifeWorkspace />;
}

function LifeWorkspace() {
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

function EntryList({
  title,
  entries,
  onSelect,
}: {
  title: string;
  entries: LifeEntry[] | undefined;
  onSelect: (entry: LifeEntry) => void;
}) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      {!entries && <p role="status">Carregando…</p>}
      {entries?.length === 0 && (
        <p className="text-muted-foreground">Nenhuma lembrança.</p>
      )}
      {entries?.map((entry) => (
        <Card key={entry.id}>
          <CardContent className="space-y-2 p-4">
            <p className="text-sm text-muted-foreground">
              {describeDate(entry.temporal)}
            </p>
            <p className="break-words">{entry.title || entry.original}</p>
            <Button variant="outline" onClick={() => onSelect(entry)}>
              {entry.kind === "seed" ? "Transformar em evento" : "Editar"}
            </Button>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

function EventEditor({
  entry,
  onClose,
}: {
  entry: LifeEntry;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(entry.title || "Viagem fictícia");
  const [date, setDate] = useState(entry.temporal);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!title.trim() || !temporalSchema.safeParse(date).success) {
      setError("Revise o título e a data.");
      return;
    }
    setBusy(true);
    try {
      await saveEntry({
        ...entry,
        title,
        kind: "event",
        temporal: date,
        updatedAt: Date.now(),
      });
      onClose();
    } catch {
      setError("Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-3 rounded-xl border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <h2 className="font-semibold">Editar evento fictício</h2>
      <label className="block space-y-1">
        Título
        <Input
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="block space-y-1">
        Precisão
        <select
          className="block w-full rounded-md border border-border bg-background p-3 text-base"
          value={date.precision}
          onChange={(event) =>
            setDate({
              ...emptyDate,
              precision: precisionSchema.parse(event.target.value),
            })
          }
        >
          <option value="unknown">Sem data</option>
          <option value="day">Dia</option>
          <option value="month">Mês</option>
          <option value="year">Ano</option>
          <option value="range">Intervalo</option>
        </select>
      </label>
      {date.precision !== "unknown" && (
        <label className="block space-y-1">
          Data (AAAA, AAAA-MM ou AAAA-MM-DD)
          <Input
            value={date.value}
            maxLength={10}
            onChange={(event) =>
              setDate({ ...date, value: event.target.value })
            }
          />
        </label>
      )}
      {date.precision === "range" && (
        <label className="block space-y-1">
          Fim (AAAA-MM-DD)
          <Input
            value={date.end}
            maxLength={10}
            onChange={(event) => setDate({ ...date, end: event.target.value })}
          />
        </label>
      )}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={date.approximate}
          onChange={(event) =>
            setDate({ ...date, approximate: event.target.checked })
          }
        />
        Aproximada
      </label>
      <p role="alert" className="text-sm">
        {error}
      </p>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          Salvar evento
        </Button>
        <Button variant="outline" disabled={busy} onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
