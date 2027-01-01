import { Button } from "@rodkisten/girassol/react";
import { ChevronRight, GitCompare } from "lucide-react";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import type { SemanticDiscovery } from "./intelligence/semantic-discovery";
import { memoryDate, memoryTitle } from "./life-timeline";

type Props = {
  hit: SemanticDiscovery["hits"][number];
  entry: LifeEntry;
  source: LifeEntry;
  contexts: readonly LifeContext[];
  onOpen: (id: string) => void;
  onContext: (context: LifeContext) => void;
  onCompare?: (id: string) => void;
};

export function SemanticConnectionCard({
  hit,
  entry,
  source,
  contexts,
  onOpen,
  onContext,
  onCompare,
}: Props) {
  const linked = contexts.filter((item) => entry.contextIds?.includes(item.id));
  return (
    <article className="min-w-0 space-y-2 rounded-xl border border-border/70 bg-card p-3">
      <button
        type="button"
        className="flex min-h-11 w-full min-w-0 items-center gap-2 text-left focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onOpen(entry.id)}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">
            {memoryDate(entry.temporal)} · Similaridade {hit.score.toFixed(2)}
          </span>
          <span className="block break-words font-medium">{memoryTitle(entry)}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
      </button>
      <dl className="space-y-2 break-words text-xs text-muted-foreground">
        <div>
          <dt className="font-medium">Referência · {memoryTitle(source)}</dt>
          <dd className="line-clamp-3">{hit.source.text}</dd>
        </div>
        <div>
          <dt className="font-medium">Trecho semelhante</dt>
          <dd className="line-clamp-3">{hit.evidence.text}</dd>
        </div>
      </dl>
      {linked.length > 0 && (
        <div className="flex flex-wrap gap-1" aria-label="Contextos cadastrados">
          {linked.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 max-w-full whitespace-normal break-words text-xs"
              onClick={() => onContext(item)}
            >
              {item.name}
            </Button>
          ))}
        </div>
      )}
      {onCompare && (
        <Button type="button" variant="ghost" className="min-h-11" onClick={() => onCompare(entry.id)}>
          <GitCompare aria-hidden="true" className="size-4" /> Comparar fontes
        </Button>
      )}
    </article>
  );
}
