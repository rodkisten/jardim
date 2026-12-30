import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB } from "./store";
import type { LifeContext } from "./context-domain";

export function ContextLabels({ ids, onSelect }: {
  ids: string[];
  onSelect?: (context: LifeContext) => void;
}) {
  const contexts = useLiveQuery(() => lifeDB().contexts.toArray());
  return (
    <div className="flex flex-wrap gap-2">
      {contexts?.filter((item) => ids.includes(item.id)).map((item) =>
        onSelect ? <button key={item.id} type="button" onClick={() => onSelect(item)}
          className="min-h-11 max-w-full break-words rounded-full border border-border/70 bg-card px-3 py-1 text-sm focus-visible:ring-2 focus-visible:ring-ring">{item.name}</button> :
          <span key={item.id} className="rounded-full bg-muted px-3 py-1 text-xs">{item.name}</span>,
      )}
    </div>
  );
}
