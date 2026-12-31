import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB } from "./store";
import { contextLabels } from "./context-domain";
import { LifeReadError } from "./LifeReadState";

export function ContextPicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const read = useLiveQuery(async () => {
    try {
      return { ok: true as const, contexts: await lifeDB().contexts.toArray() };
    } catch {
      return { ok: false as const };
    }
  }, [attempt]);
  const contexts = read?.ok ? read.contexts : undefined;

  return (
    <fieldset className="space-y-2">
      <legend>Pessoas, relações e capítulos</legend>
      {!read && <p role="status" className="text-sm text-muted-foreground">Abrindo contextos…</p>}
      {read?.ok === false && <LifeReadError label="Não foi possível ler os contextos." onRetry={() => setAttempt((value) => value + 1)} />}
      {contexts?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum contexto criado.</p>}
      {contexts?.map((item) => (
        <label key={item.id} className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={selected.includes(item.id)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...selected, item.id]
                  : selected.filter((id) => id !== item.id),
              )
            }
          />
          <span className="break-words">
            {item.name} · {contextLabels[item.kind]}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
