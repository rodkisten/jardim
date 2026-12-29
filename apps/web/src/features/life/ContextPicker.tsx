import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB } from "./store";
import { contextLabels } from "./context-domain";

export function ContextPicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const contexts = useLiveQuery(() => lifeDB().contexts.toArray());

  return (
    <fieldset className="space-y-2">
      <legend>Pessoas, relações e capítulos</legend>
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
