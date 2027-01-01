import { Button } from "@rodkisten/girassol/react";
import { Sparkles } from "lucide-react";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import type { SemanticDiscovery } from "./intelligence/semantic-discovery";
import { useSemanticDiscovery } from "./intelligence/use-semantic-discovery";
import { SemanticConnectionCard } from "./SemanticConnectionCard";

type Props = {
  title: string;
  description: string;
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
  anchorIds: readonly string[];
  excludedIds?: readonly string[];
  onOpen: (id: string) => void;
  onContext: (context: LifeContext) => void;
  onCompare?: (id: string) => void;
  onSearch: () => void;
};

const noExclusions: readonly string[] = [];

function reportMessage(report: SemanticDiscovery) {
  if (report.state !== "ready") {
    return "Ative ou atualize o índice na busca da história para encontrar conexões.";
  }
  const count = report.compared + "/" + report.eligible + " lembranças comparadas.";
  if (!report.hits.length) return count + " Nenhuma afinidade suficiente encontrada.";
  return count + " Afinidade textual não comprova acontecimentos, identidades ou relações.";
}

export function SemanticConnections({
  title,
  description,
  entries,
  contexts,
  anchorIds,
  excludedIds = noExclusions,
  onOpen,
  onContext,
  onCompare,
  onSearch,
}: Props) {
  const local = useSemanticDiscovery(entries, contexts, anchorIds, excludedIds);
  const report = local.state?.report;
  const loading = local.state?.phase === "loading";
  const active = new Map(entries.map((entry) => [entry.id, entry]));
  if (!anchorIds.length) return null;
  return (
    <section className="min-w-0 space-y-3 rounded-2xl border border-border/70 bg-card/65 p-3 sm:p-4">
      <h2 className="flex items-center gap-2 font-serif text-xl">
        <Sparkles aria-hidden="true" className="size-5 shrink-0 text-primary" />
        {title}
      </h2>
      <p className="text-sm text-muted-foreground">{description}</p>
      {loading ? (
        <Button type="button" variant="outline" className="min-h-11" onClick={local.cancel}>Cancelar</Button>
      ) : (
        <Button type="button" variant="outline" className="min-h-11" onClick={local.discover}>
          {report ? "Atualizar conexões" : "Encontrar conexões"}
        </Button>
      )}
      {loading && <p role="status" className="text-xs text-muted-foreground">Comparando vetores locais…</p>}
      {local.state?.phase === "error" && (
        <p role="status" className="text-sm text-muted-foreground">
          O índice mudou ou ficou indisponível. Tente novamente.
        </p>
      )}
      {report && <p role="status" className="text-xs text-muted-foreground">{reportMessage(report)}</p>}
      {report && report.state !== "ready" && (
        <Button type="button" variant="ghost" className="min-h-11" onClick={onSearch}>Abrir busca semântica</Button>
      )}
      {report?.hits.map((hit) => {
        const entry = active.get(hit.id);
        const source = active.get(hit.source.entryId);
        if (!entry || !source) return null;
        return (
          <SemanticConnectionCard
            key={hit.id}
            hit={hit}
            entry={entry}
            source={source}
            contexts={contexts}
            onOpen={onOpen}
            onContext={onContext}
            onCompare={onCompare}
          />
        );
      })}
    </section>
  );
}
