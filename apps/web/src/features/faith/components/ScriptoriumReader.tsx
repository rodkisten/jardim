import { ScriptoriumOriginalPages } from "./ScriptoriumOriginalPages";
import { useState, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  useReadingPreferences,
  useReadingPosition,
} from "./scriptorium-reading";
import { ScriptoriumAnnotationPanel } from "./ScriptoriumAnnotationPanel";
import { ScriptoriumOutline } from "./ScriptoriumOutline";
import {
  AnnotatedUnit,
  useScriptoriumAnnotations,
} from "./ScriptoriumAnnotations";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";

type ReadingUnit = {
  id: number;
  reference: string;
  ordinal: number;
  body: string;
};
export function ScriptoriumReader({
  edition,
  title,
  label,
}: {
  edition: string;
  title?: string;
  label?: string;
}) {
  const { preferences, update } = useReadingPreferences();
  const { immersive, fontSize } = preferences;
  const [position, setPosition] = useReadingPosition(edition);
  const [cursor, setCursor] = useState(() => position - 1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [targetUnit, setTargetUnit] = useState<number | null>(null);
  const reader = useRef<HTMLElement>(null);
  const stats = useQuery({
    queryKey: ["scriptorium", "stats", edition],
    queryFn: async ({
      signal,
    }): Promise<{ total: number; lastOrdinal: number }> => {
      const response = await fetch(
        "/faith/scriptorium/stats?" + new URLSearchParams({ edition }),
        { signal },
      );
      if (!response.ok) throw new Error("Progresso indisponível");
      return response.json();
    },
  });
  const percent = stats.data?.total
    ? Math.min(
        100,
        Math.round(((position + 1) / (stats.data.lastOrdinal + 1)) * 100),
      )
    : 0;
  const annotations = useScriptoriumAnnotations(edition);
  const query = useInfiniteQuery({
    queryKey: ["scriptorium", "units", edition, cursor],
    initialPageParam: cursor,
    queryFn: async ({ signal, pageParam }): Promise<ReadingUnit[]> => {
      const response = await fetch(
        "/faith/scriptorium/units?" +
          new URLSearchParams({
            edition,
            after: String(pageParam),
          }),
        { signal, credentials: "same-origin" },
      );
      if (!response.ok) throw new Error("Leitura indisponível");
      return (await response.json()).items;
    },
    getNextPageParam: (page) =>
      page.length === 100 ? page.at(-1)?.ordinal : undefined,
  });
  useEffect(() => {
    if (targetUnit === null || !query.data) return;
    const element = document.getElementById("scriptorium-unit-" + targetUnit);
    if (!element) return;
    element.scrollIntoView({ block: "start" });
    setTargetUnit(null);
  }, [targetUnit, query.data]);
  if (query.isPending) return <p role="status">Abrindo obra…</p>;
  if (query.isError && !query.data)
    return (
      <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
    );
  const units = query.data?.pages.flat() ?? [];
  return (
    <section
      ref={reader}
      aria-label="Leitor"
      style={{ fontSize }}
      className={
        fullscreen
          ? "fixed inset-0 z-[100] overflow-y-auto bg-background p-4 pb-12 space-y-3"
          : "mx-auto max-w-prose space-y-3 pb-28"
      }
    >
      <header className="sticky top-0 z-10 space-y-1 border-b border-border bg-background py-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="flex items-center justify-between gap-2">
          <h2 className="jardim-editorial text-xl">{title ?? "Leitura"}</h2>
          <Button
            variant="ghost"
            aria-pressed={immersive}
            onClick={() => update({ immersive: !immersive })}
          >
            {immersive ? "Ferramentas" : "Só texto"}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            aria-label="Diminuir fonte"
            disabled={fontSize <= 14}
            onClick={() => update({ fontSize: fontSize - 2 })}
          >
            A−
          </Button>
          <Button
            variant="ghost"
            aria-label="Aumentar fonte"
            disabled={fontSize >= 26}
            onClick={() => update({ fontSize: fontSize + 2 })}
          >
            A+
          </Button>
          <Button
            variant="ghost"
            aria-pressed={fullscreen}
            onClick={() => setFullscreen(!fullscreen)}
          >
            {fullscreen ? "Sair da tela inteira" : "Tela inteira"}
          </Button>
        </div>
        {!immersive && (
          <Button
            variant="ghost"
            aria-expanded={showAnnotations}
            onClick={() => setShowAnnotations(!showAnnotations)}
          >
            Anotações ({annotations.query.data?.length ?? 0})
          </Button>
        )}
        {!immersive && (
          <div
            role="status"
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            {annotations.syncStatus === "syncing" ? (
              <RefreshCw className="size-3 animate-spin motion-reduce:animate-none" />
            ) : annotations.syncStatus === "offline" ||
              annotations.syncStatus === "error" ? (
              <CloudOff className="size-3" />
            ) : (
              <Cloud className="size-3" />
            )}
            {!annotations.hasScope
              ? "Sessão indisponível"
              : annotations.syncStatus === "syncing"
                ? "Sincronizando anotações…"
                : annotations.syncStatus === "offline"
                  ? "Offline · salvo neste dispositivo"
                  : annotations.syncStatus === "error" || annotations.pending
                    ? "Sincronização pendente"
                    : "Anotações sincronizadas"}
            {annotations.hasScope && annotations.pending > 0 && (
              <span> · {annotations.pending}</span>
            )}
          </div>
        )}
        {stats.data && (
          <div className="space-y-1">
            <progress
              className="h-1 w-full"
              max={100}
              value={percent}
              aria-label="Posição na obra"
            />
            <p className="text-xs text-muted-foreground">
              {percent}% · posição {position + 1} de {stats.data.total}
            </p>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {units.length} unidades carregadas
        </p>
      </header>
      {!units.length && (
        <div className="space-y-3">
          <p className="text-muted-foreground">
            Texto ainda não indexado. Consulte o documento original.
          </p>
          <a
            className="inline-flex rounded-lg border border-border px-4 py-2"
            href={
              "/faith/scriptorium/original?" + new URLSearchParams({ edition })
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            Consultar original
          </a>
        </div>
      )}
      {annotations.query.isError && (
        <Button
          variant="outline"
          onClick={() => void annotations.query.refetch()}
        >
          Recarregar anotações
        </Button>
      )}
      {annotations.mutation.isError && (
        <p role="alert">Não foi possível salvar a anotação.</p>
      )}
      {!immersive && showAnnotations && annotations.query.isSuccess && (
        <ScriptoriumAnnotationPanel
          items={annotations.query.data}
          units={units}
          onNavigate={(id, ordinal) => {
            setShowAnnotations(false);
            setTargetUnit(id);
            if (!units.some((unit) => unit.id === id) && ordinal != null) {
              setPosition(ordinal);
              setCursor(ordinal - 1);
            }
          }}
        />
      )}
      {!immersive && <ScriptoriumOriginalPages edition={edition} />}
      {!immersive && (
        <ScriptoriumOutline
          edition={edition}
          onChoose={(ordinal) => {
            setPosition(ordinal);
            setCursor(ordinal - 1);
          }}
        />
      )}
      {cursor !== -1 && (
        <Button
          variant="outline"
          onClick={() => {
            setPosition(0);
            setCursor(-1);
          }}
        >
          Voltar ao início
        </Button>
      )}
      {units.map((unit) => (
        <div
          key={unit.id}
          id={"scriptorium-unit-" + unit.id}
          className="scroll-mt-24"
        >
          <AnnotatedUnit
            unit={unit}
            state={annotations}
            immersive={immersive}
          />
          <button
            type="button"
            className="text-xs text-muted-foreground"
            onClick={() => setPosition(unit.ordinal)}
          >
            {position === unit.ordinal ? "Posição salva" : "Retomar daqui"}
          </button>
        </div>
      ))}
      {query.hasNextPage && (
        <Button
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Carregando…" : "Continuar leitura"}
        </Button>
      )}
      {query.isFetchNextPageError && (
        <p role="alert">Não foi possível carregar a próxima página.</p>
      )}
    </section>
  );
}
