import { ScriptoriumOriginalPages } from "./ScriptoriumOriginalPages";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  useReadingViewport,
  readingPercent,
  chapterLabel,
} from "./scriptorium-viewport";
import { collectFootnotes } from "./scriptorium-editorial";
import { useQuery } from "@tanstack/react-query";
import {
  useReadingPreferences,
  useReadingPosition,
} from "./scriptorium-reading";
import { ScriptoriumAnnotationPanel } from "./ScriptoriumAnnotationPanel";
import { ScriptoriumSelection } from "./ScriptoriumSelection";
import {
  ScriptoriumBiblePopover,
  type ScriptureTarget,
} from "./ScriptoriumBiblePopover";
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
  List,
  X,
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
  const editorial = /(?:Gutenberg|CCEL|Une Sacra|Didasteia)/i.test(label ?? "");
  const [targetUnit, setTargetUnit] = useState<number | null>(null);
  const reader = useRef<HTMLElement>(null);
  const nextPage = useRef<HTMLDivElement>(null);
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
  const units = useMemo(() => query.data?.pages.flat() ?? [], [query.data]);
  const [fraction, setFraction] = useState(0);
  const [chapter, setChapter] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [showOutline, setShowOutline] = useState(false);
  const [scripture, setScripture] = useState<ScriptureTarget | null>(null);
  const [footnote, setFootnote] = useState<{
    number: string;
    text: string;
  } | null>(null);
  const percent = readingPercent(position, fraction, stats.data?.lastOrdinal);
  const notes = useMemo(
    () => collectFootnotes(editorial ? (query.data?.pages.flat() ?? []) : []),
    [editorial, query.data],
  );
  useReadingViewport(
    reader,
    query.data,
    fullscreen,
    showPreliminaries,
    (current) => {
      setPosition(current.ordinal);
      setFraction(current.fraction);
      setChapter(chapterLabel(current.reference));
      setScrolled(current.scrolled);
    },
  );
  useEffect(() => {
    if (targetUnit === null || !query.data) return;
    const element = document.getElementById("scriptorium-unit-" + targetUnit);
    if (!element) return;
    element.scrollIntoView({ block: "start" });
    setTargetUnit(null);
  }, [targetUnit, query.data]);
  useEffect(() => {
    const node = nextPage.current;
    if (!node || !query.hasNextPage || query.isFetchingNextPage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting))
          void query.fetchNextPage();
      },
      { root: fullscreen ? reader.current : null, rootMargin: "700px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [
    query.hasNextPage,
    query.isFetchingNextPage,
    query.fetchNextPage,
    query.data,
    fullscreen,
  ]);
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
      data-reading-ordinal={unit.ordinal}
      data-reading-reference={unit.reference}
      className="scroll-mt-28 space-y-2"
    >
      <AnnotatedUnit
        unit={unit}
        state={annotations}
        immersive={immersive}
        editorial={editorial}
        footnotes={notes}
        onScripture={(target) => {
          setShowTools(false);
          setShowOutline(false);
          setShowAnnotations(false);
          setFootnote(null);
          setScripture(target);
        }}
        onFootnote={(note) => {
          setShowTools(false);
          setShowOutline(false);
          setShowAnnotations(false);
          setScripture(null);
          setFootnote(note);
        }}
      />
    </div>
  );
  return (
    <section
      ref={reader}
      aria-label="Leitor"
      data-scriptorium-reader
      style={{ fontSize }}
      className={
        fullscreen
          ? "fixed inset-0 z-[100] overflow-y-auto bg-background px-5 pb-12 pt-[env(safe-area-inset-top)] space-y-4"
          : "mx-auto min-w-0 max-w-prose space-y-4 pb-12"
      }
    >
      <div
        className="scriptorium-toolbar sticky top-0 z-30 -mx-2"
        data-scrolled={scrolled}
        data-panel-open={
          showTools || showOutline || showAnnotations || Boolean(footnote)
        }
      >
        <div className="flex items-center gap-1 px-2 py-1">
          {onBack && (
            <Button
              variant="ghost"
              aria-label="Voltar ao acervo"
              onClick={onBack}
            >
              <ArrowLeft className="size-5" />
            </Button>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs text-muted-foreground">
              {title ?? "Leitura"}
            </div>
            <div className="truncate text-sm font-medium" aria-live="off">
              {chapter || chapterLabel(units[0]?.reference ?? "") || "Leitura"}
            </div>
          </div>
          <Button
            variant="ghost"
            aria-label="Sumário"
            aria-expanded={showOutline}
            onClick={() => {
              setShowOutline(!showOutline);
              setShowTools(false);
              setShowAnnotations(false);
              setFootnote(null);
            }}
          >
            <List className="size-5" />
          </Button>
          <Button
            variant="ghost"
            aria-label="Preferências de leitura"
            aria-expanded={showTools}
            onClick={() => {
              setShowTools(!showTools);
              setShowOutline(false);
              setShowAnnotations(false);
              setFootnote(null);
            }}
          >
            <Settings2 className="size-5" />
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
            className="h-0.5 bg-muted"
            role="progressbar"
            aria-label="Progresso da leitura"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-primary transition-[width] duration-300"
              style={{ width: percent + "%" }}
            />
          </div>
        )}
        {(showTools || showOutline || showAnnotations || footnote) && (
          <div
            className="scriptorium-panel"
            role="region"
            aria-label="Ferramentas de leitura"
          >
            <div className="mb-2 flex items-center justify-between text-sm font-medium">
              {footnote
                ? "Nota " + footnote.number
                : showAnnotations
                  ? "Minhas anotações"
                  : showOutline
                    ? "Sumário"
                    : "Ajustes de leitura"}
              <Button
                variant="ghost"
                aria-label="Fechar painel"
                onClick={() => {
                  setShowTools(false);
                  setShowOutline(false);
                  setShowAnnotations(false);
                  setFootnote(null);
                }}
              >
                <X className="size-4" />
              </Button>
            </div>
            {footnote ? (
              <p className="whitespace-pre-line text-sm leading-relaxed">
                {footnote.text}
              </p>
            ) : showAnnotations ? (
              annotations.query.isSuccess ? (
                <ScriptoriumAnnotationPanel
                  items={annotations.query.data}
                  units={units}
                  onDelete={(id) => annotations.mutation.mutate(id)}
                  deleting={annotations.mutation.isPending}
                  onNavigate={(id, ordinal) => {
                    setShowAnnotations(false);
                    setShowTools(false);
                    setShowPreliminaries(true);
                    setTargetUnit(id);
                    if (
                      !units.some((unit) => unit.id === id) &&
                      ordinal != null
                    ) {
                      setPosition(ordinal);
                      setCursor(ordinal - 1);
                    }
                  }}
                />
              ) : (
                <p role="status">Carregando anotações…</p>
              )
            ) : showOutline ? (
              <ScriptoriumOutline
                edition={edition}
                expanded
                currentOrdinal={position}
                onChoose={(ordinal) => {
                  setShowOutline(false);
                  setPosition(ordinal);
                  const unit = units.find((item) => item.ordinal === ordinal);
                  if (unit) {
                    setShowPreliminaries(true);
                    setTargetUnit(unit.id);
                  } else {
                    setCursor(ordinal - 1);
                    reader.current?.scrollIntoView({ block: "start" });
                  }
                }}
              />
            ) : (
              <div className="scriptorium-settings space-y-3 text-sm">
                <div className="scriptorium-setting-row">
                  <span>Tamanho da fonte</span>
                  <div className="scriptorium-font-stepper">
                    <Button
                      variant="outline"
                      disabled={fontSize <= 14}
                      onClick={() => update({ fontSize: fontSize - 2 })}
                    >
                      A−
                    </Button>
                    <span className="tabular-nums">{fontSize}px</span>
                    <Button
                      variant="outline"
                      disabled={fontSize >= 26}
                      onClick={() => update({ fontSize: fontSize + 2 })}
                    >
                      A+
                    </Button>
                  </div>
                </div>
                <div className="scriptorium-setting-actions">
                  <Button
                    variant="ghost"
                    aria-pressed={immersive}
                    onClick={() => update({ immersive: !immersive })}
                  >
                    {immersive
                      ? "Mostrar ferramentas de anotação"
                      : "Modo só texto"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setShowTools(false);
                      setShowAnnotations(true);
                    }}
                  >
                    Minhas anotações ({annotations.query.data?.length ?? 0})
                  </Button>
                </div>
                <div
                  role="status"
                  className="flex gap-2 items-center text-xs text-muted-foreground"
                >
                  {annotations.syncStatus === "syncing" ? (
                    <RefreshCw className="size-3 animate-spin" />
                  ) : annotations.syncStatus === "offline" ||
                    annotations.syncStatus === "error" ? (
                    <CloudOff className="size-3" />
                  ) : (
                    <Cloud className="size-3" />
                  )}
                  {!annotations.hasScope
                    ? "Sessão indisponível"
                    : annotations.syncStatus === "syncing"
                      ? "Sincronizando…"
                      : annotations.syncStatus === "error" ||
                          annotations.pending
                        ? "Sincronização pendente"
                        : annotations.syncStatus === "offline"
                          ? "Offline · salvo neste dispositivo"
                          : "Anotações sincronizadas"}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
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
      {!immersive && <ScriptoriumOriginalPages edition={edition} />}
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
      <div className="scriptorium-reading-content space-y-6">
        {units.slice(collapseCount).map(renderUnit)}
      </div>
      {scripture && (
        <ScriptoriumBiblePopover
          key={scripture.label}
          target={scripture}
          onClose={() => setScripture(null)}
        />
      )}
      <ScriptoriumSelection reader={reader} units={units} state={annotations} />
      <div
        className="scriptorium-progress"
        aria-label="Percentual da obra lido"
      >
        <span>{chapter || chapterLabel(units[0]?.reference ?? "")}</span>
        <span>{stats.data ? percent + "% lido" : "Carregando progresso…"}</span>
      </div>
      <div ref={nextPage} aria-hidden="true" />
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
