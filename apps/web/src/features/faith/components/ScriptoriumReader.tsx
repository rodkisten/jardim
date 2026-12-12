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
import {
  ArrowLeft,
  BookOpen,
  Cloud,
  CloudOff,
  Maximize,
  Minimize,
  RefreshCw,
  Settings2,
} from "lucide-react";
import "./scriptorium-reader.css";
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
  onBack,
}: {
  edition: string;
  title?: string;
  label?: string;
  onBack?: () => void;
}) {
  const { preferences, update } = useReadingPreferences();
  const { immersive, fontSize } = preferences;
  const [position, setPosition] = useReadingPosition(edition);
  const [cursor, setCursor] = useState(() => position - 1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [showPreliminaries, setShowPreliminaries] = useState(false);
  const editorial = /(?:Gutenberg|CCEL)/i.test(label ?? "");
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
  if (query.isPending)
    return (
      <div className="space-y-3">
        {onBack && (
          <Button variant="ghost" onClick={onBack}>
            Voltar ao acervo
          </Button>
        )}
        <p role="status">Abrindo obra…</p>
      </div>
    );
  if (query.isError && !query.data)
    return (
      <div className="space-y-3">
        {onBack && (
          <Button variant="ghost" onClick={onBack}>
            Voltar ao acervo
          </Button>
        )}
        <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
      </div>
    );
  const units = query.data?.pages.flat() ?? [];
  const firstHeading = editorial
    ? units.findIndex((unit) => /^CAPÍTULO · /.test(unit.reference))
    : -1;
  const preliminaries =
    firstHeading > 0
      ? units
          .slice(0, firstHeading)
          .filter((unit) => /^Front matter/.test(unit.reference))
      : [];
  const collapseCount =
    cursor === -1 && preliminaries.length === firstHeading
      ? preliminaries.length
      : 0;
  const renderUnit = (unit: ReadingUnit) => (
    <div
      key={unit.id}
      id={"scriptorium-unit-" + unit.id}
      className="scroll-mt-20 space-y-2"
    >
      <AnnotatedUnit
        unit={unit}
        state={annotations}
        immersive={immersive}
        editorial={editorial}
      />
      {!immersive && (
        <button
          type="button"
          className="text-xs text-muted-foreground"
          onClick={() => setPosition(unit.ordinal)}
        >
          {position === unit.ordinal ? "Posição salva" : "Retomar daqui"}
        </button>
      )}
    </div>
  );
  return (
    <section
      ref={reader}
      aria-label="Leitor"
      style={{ fontSize }}
      className={
        fullscreen
          ? "fixed inset-0 z-[100] overflow-y-auto bg-background px-5 pb-12 pt-[env(safe-area-inset-top)] space-y-4"
          : "mx-auto min-w-0 max-w-prose space-y-4 pb-12"
      }
    >
      <div className="sticky top-0 z-10 -mx-2 flex items-center gap-1 rounded-b-xl border-b border-border/50 bg-background/95 px-2 py-1 backdrop-blur-md">
        {onBack && (
          <Button
            variant="ghost"
            aria-label="Voltar ao acervo"
            onClick={onBack}
          >
            <ArrowLeft className="size-5" />
          </Button>
        )}
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {title ?? "Leitura"}
        </span>
        {stats.data && (
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {percent}%
          </span>
        )}
        <Button
          variant="ghost"
          aria-label="Preferências de leitura"
          aria-expanded={showTools}
          onClick={() => setShowTools(!showTools)}
        >
          <Settings2 className="size-4" />
        </Button>
        <Button
          variant="ghost"
          aria-label={fullscreen ? "Sair da tela inteira" : "Tela inteira"}
          onClick={() => setFullscreen(!fullscreen)}
        >
          {fullscreen ? (
            <Minimize className="size-4" />
          ) : (
            <Maximize className="size-4" />
          )}
        </Button>
      </div>
      {stats.data && (
        <div
          role="progressbar"
          aria-label="Posição na obra"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: percent + "%" }}
          />
        </div>
      )}
      <header className="space-y-2 py-3">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-muted-foreground">
          <BookOpen className="size-3.5" /> Alexandria
        </p>
        <h2 className="jardim-editorial break-words text-2xl leading-tight">
          {title ?? "Leitura"}
        </h2>
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Sobre esta edição</summary>
          <p className="mt-2 leading-relaxed">{label}</p>
          <p className="mt-1">
            {stats.data?.total ?? units.length} unidades de leitura
          </p>
        </details>
      </header>
      {showTools && (
        <div className="space-y-2 rounded-xl border border-border bg-card p-3 text-sm">
          <div className="flex flex-wrap items-center gap-1">
            <Button
              variant="ghost"
              aria-label="Diminuir fonte"
              disabled={fontSize <= 14}
              onClick={() => update({ fontSize: fontSize - 2 })}
            >
              A−
            </Button>
            <span className="text-xs tabular-nums text-muted-foreground">
              {fontSize}px
            </span>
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
              aria-pressed={immersive}
              onClick={() => update({ immersive: !immersive })}
            >
              {immersive ? "Mostrar ferramentas" : "Só texto"}
            </Button>
            <Button
              variant="ghost"
              aria-expanded={showAnnotations}
              onClick={() => setShowAnnotations(!showAnnotations)}
            >
              Anotações ({annotations.query.data?.length ?? 0})
            </Button>
          </div>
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
        </div>
      )}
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
            setShowPreliminaries(true);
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
            reader.current?.scrollIntoView({ block: "start" });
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
      {collapseCount > 0 && (
        <div className="rounded-xl border border-border/70 p-3">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium"
            aria-expanded={showPreliminaries}
            onClick={() => setShowPreliminaries(!showPreliminaries)}
          >
            Material preliminar da edição
            <span className="text-xs text-muted-foreground">
              {showPreliminaries ? "Recolher" : "Abrir"}
            </span>
          </button>
          <p className="mt-1 text-xs text-muted-foreground">
            Prefácios, créditos e índices originais, preservados.
          </p>
          {showPreliminaries && (
            <div className="mt-4 space-y-4">
              {units.slice(0, collapseCount).map(renderUnit)}
            </div>
          )}
        </div>
      )}
      <div className="space-y-5">
        {units.slice(collapseCount).map(renderUnit)}
      </div>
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
