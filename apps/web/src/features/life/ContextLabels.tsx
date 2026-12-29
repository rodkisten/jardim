import { useLiveQuery } from "dexie-react-hooks";
import { lifeDB } from "./store";

export function ContextLabels({ ids }: { ids: string[] }) {
  const contexts = useLiveQuery(() => lifeDB().contexts.toArray());

  return (
    <div className="flex flex-wrap gap-2">
      {contexts
        ?.filter((item) => ids.includes(item.id))
        .map((item) => (
          <span
            key={item.id}
            className="rounded-full bg-muted px-3 py-1 text-xs"
          >
            {item.name}
          </span>
        ))}
    </div>
  );
}
