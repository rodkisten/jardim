import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import { useRealSearch } from "./intelligence/use-real-search";
import { useLifeViewState } from "./life-view-state";
import { memoryDate, memoryTitle } from "./life-timeline";

type Props = {
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
  onOpen: (id: string) => void;
};

type Local = ReturnType<typeof useRealSearch>;

function ProgressMeter({
  progress,
  loading,
}: {
  progress: Local["progress"];
  loading: boolean;
}) {
  const limit = loading ? progress?.modelBytes ?? 0 : progress?.total ?? 0;
  const done = loading ? progress?.loadedBytes ?? 0 : progress?.processed ?? 0;
  return (
    <div className="space-y-1">
      <progress
        className="h-2 w-full accent-primary"
        value={limit ? Math.min(done, limit) : undefined}
        max={limit || 1}
        aria-label={loading ? "Carregamento do modelo" : "Indexação do acervo"}
      />
      <p className="text-xs text-muted-foreground">
        {loading
          ? Math.round(done / 1000000) + " / " +
            Math.round((limit || 135000000) / 1000000) + " MB"
          : done + " / " + limit + " lembranças"}
      </p>
    </div>
  );
}

function IndexProgress({ local }: { local: Local }) {
  const progress = local.progress;
  const loading = !progress || progress.phase === "loading";
  const indexing = !!progress && !progress.indexed && !loading;

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <p role="status" className="text-xs text-muted-foreground">
          {loading
            ? "Carregando modelo local…"
            : indexing
              ? "Indexando lembranças…"
              : progress?.phase === "searching"
                ? "Buscando…"
                : "Índice local pronto"}
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={local.pause}>
          Pausar
        </Button>
      </div>
      {(loading || indexing) && <ProgressMeter progress={progress} loading={loading} />}
      {progress && !loading && (
        <p className="text-xs text-muted-foreground">
          {progress.generated} processadas · {progress.reused} reutilizadas ·{" "}
          {progress.processed}/{progress.total} indexadas
        </p>
      )}
    </>
  );
}

function SearchResults({
  report,
  entries,
  onOpen,
}: {
  report: NonNullable<Local["report"]>;
  entries: Props["entries"];
  onOpen: Props["onOpen"];
}) {
  const active = new Map(entries.map((entry) => [entry.id, entry]));
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        {report.indexed} de {report.total} lembranças indexadas. Similaridade
        não é confirmação.
      </p>
      {report.hits.map((hit) => {
        const entry = active.get(hit.id);
        if (!entry) return null;
        return (
          <Button
            key={hit.id}
            type="button"
            variant="outline"
            className="h-auto min-h-11 w-full min-w-0 justify-start whitespace-normal py-3 text-left"
            onClick={() => onOpen(hit.id)}
          >
            <span className="min-w-0 space-y-1 break-words">
              <span className="block text-xs text-muted-foreground">{memoryDate(entry.temporal)}</span>
              <span className="block font-medium">{memoryTitle(entry)}</span>
              <span className="block text-xs text-muted-foreground">
                {hit.similarity === undefined ? "Correspondência lexical" : "Similaridade " + hit.similarity.toFixed(2)}
              </span>
              {hit.evidence && <span className="block line-clamp-3 text-xs font-normal">{hit.evidence.text}</span>}
            </span>
          </Button>
        );
      })}
      {!report.hits.length && (
        <p className="text-sm text-muted-foreground">Nenhum resultado.</p>
      )}
    </div>
  );
}

function CacheControl({ local }: { local: Local }) {
  const [confirm, setConfirm] = useState(false);
  if (!confirm)
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={local.clearing}
        onClick={() => setConfirm(true)}
      >
        Limpar cache local
      </Button>
    );
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Remover pesos e vetores deste dispositivo? As lembranças e mídias não
        serão apagadas.
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={local.clearing}
          onClick={() => {
            setConfirm(false);
            void local.clear();
          }}
        >
          Remover cache
        </Button>
        <Button type="button" variant="ghost" onClick={() => setConfirm(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

export function LocalSemanticSearch({ entries, contexts, onOpen }: Props) {
  const [query, setQuery] = useLifeViewState("semantic:query", "");
  const local = useRealSearch(entries, contexts);
  const ready = local.progress?.phase === "ready" && local.progress.indexed;

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-serif text-lg">Busca semântica local</h2>
      {!local.enabled ? (
        <>
          <p className="text-xs text-muted-foreground">
            Ativa E5 INT8 neste dispositivo. Na primeira vez, baixa cerca de
            135 MB de pesos e tokenizer. O cache local de pesos e vetores
            permite retomar sem reprocessar lembranças inalteradas. O navegador
            pode remover o cache. O E5 original é MIT; a conversão ONNX não
            declara licença separada.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={local.clearing}
            onClick={local.start}
          >
            Ativar / retomar modelo local
          </Button>
        </>
      ) : (
        <>
          <IndexProgress local={local} />
          {ready && (
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void local.search(query);
              }}
            >
              <input
                className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-base"
                aria-label="Consulta semântica"
                placeholder="Descreva uma lembrança"
                value={query}
                maxLength={300}
                onChange={(event) => {
                  setQuery(event.target.value);
                  local.clearReport();
                }}
              />
              <Button type="submit" disabled={!query.trim()}>
                Buscar
              </Button>
            </form>
          )}
          {local.report && (
            <SearchResults report={local.report} entries={entries} onOpen={onOpen} />
          )}
        </>
      )}
      {local.message && (
        <p role="status" className="text-xs text-muted-foreground">
          {local.message}
        </p>
      )}
      <CacheControl local={local} />
    </section>
  );
}
