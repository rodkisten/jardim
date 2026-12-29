import { useState } from "react";
import { Button, Input } from "@rodkisten/girassol/react";
import { saveContext } from "./store";
import { type ContextKind, type LifeContext } from "./context-domain";
import { type LifeTemporal } from "./temporal";
import { ContextDate } from "./ContextDate";

const unknownDate: LifeTemporal = {
  precision: "unknown",
  value: "",
  end: "",
  approximate: false,
};

export function ContextEditor({
  entry,
  people,
  onClose,
}: {
  entry: LifeContext | null;
  people: LifeContext[];
  onClose: () => void;
}) {
  const [kind, setKind] = useState<ContextKind>(entry?.kind ?? "person");
  const [name, setName] = useState(entry?.name ?? "");
  const [personId, setPersonId] = useState(
    entry?.kind === "relationship" ? entry.personId : "",
  );
  const [temporal, setTemporal] = useState(entry?.temporal ?? unknownDate);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      const base = { id: entry?.id ?? crypto.randomUUID(), name, temporal };
      await saveContext(
        kind === "relationship"
          ? { ...base, kind, personId }
          : { ...base, kind },
        entry ?? undefined,
      );
      onClose();
    } catch {
      setError("Revise os dados antes de salvar.");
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
      <label className="block space-y-1">
        Tipo
        <select
          className="w-full rounded-md border bg-background p-3 text-base"
          value={kind}
          disabled={Boolean(entry)}
          onChange={(event) => setKind(event.target.value as ContextKind)}
        >
          <option value="person">Pessoa</option>
          <option value="chapter">Capítulo</option>
          <option value="relationship">Relacionamento</option>
        </select>
      </label>
      <label className="block space-y-1">
        Nome
        <Input
          value={name}
          maxLength={120}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {kind === "relationship" && (
        <label className="block space-y-1">
          Pessoa
          <select
            className="w-full rounded-md border bg-background p-3 text-base"
            value={personId}
            required
            onChange={(event) => setPersonId(event.target.value)}
          >
            <option value="">Selecione</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <ContextDate value={temporal} onChange={setTemporal} />
      <p role="alert">{error}</p>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          Salvar
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={busy}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
