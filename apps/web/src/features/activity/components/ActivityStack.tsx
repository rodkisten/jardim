import { githubRepository } from "../lib/stack-key";
import { ActivityEntry } from "./ActivityEntry";
import type { ActivityRecord } from "../lib/types";

function stackLabel(url: string) {
  try {
    return githubRepository(url) ?? new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function ActivityStack({ items }: { items: ActivityRecord[] }) {
  const first = items[0];
  if (!first) return null;
  if (items.length === 1) return <ActivityEntry item={first} />;
  return (
    <div className="relative space-y-2 rounded-2xl border border-border bg-muted/20 p-2">
      <ActivityEntry item={first} />
      <details className="group">
        <summary className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-foreground">
          {stackLabel(first.url) && (
            <span className="mr-2 font-semibold">{stackLabel(first.url)}</span>
          )}
          {items.length} visitas · expandir histórico
        </summary>
        <div className="mt-2 space-y-2">
          {items.slice(1).map((item) => (
            <ActivityEntry key={item.id} item={item} />
          ))}
        </div>
      </details>
    </div>
  );
}
