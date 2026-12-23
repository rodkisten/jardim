import { useEffect, useMemo, useRef, useState } from "react";
import { FileIcon } from "../../../components/ui/file-icon";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Search,
  X,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { GitHubLazyDiff } from "./GitHubLazyDiff";
import { GitHubFileContent } from "./GitHubFileContent";
import { useGitHubFiles } from "./useGitHubFiles";
import type { GitHubFileChangeData } from "./GitHubFileChange";
import { warmPierreDiff } from "./pierre-preload";

interface GitHubFilesViewerProps {
  url: string;
  kind: "commit" | "pull";
  total?: number;
}

interface FilePickerProps {
  files: GitHubFileChangeData[];
  selected: string | undefined;
  onSelect: (filename: string) => void;
}

function FilePicker({ files, selected, onSelect }: FilePickerProps) {
  return (
    <div
      className="max-h-60 space-y-1 overflow-y-auto overscroll-contain"
      aria-label="Arquivos alterados"
    >
      {files.map((file) => {
        const active = selected === file.filename;
        const segments = file.filename.split("/");
        const name = segments.pop();
        const directory = segments.join("/");

        return (
          <button
            key={file.filename}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(file.filename)}
            onPointerEnter={() => {
              warmPierreDiff();
            }}
            className="flex min-h-12 w-full min-w-0 items-center gap-2 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-muted/60 aria-pressed:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-400"
          >
            <FileIcon path={file.filename} className="size-5 shrink-0" />

            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">
                {name}
              </span>

              {directory && (
                <span className="block truncate font-mono text-[10px] text-muted-foreground">
                  {directory}/
                </span>
              )}
            </span>

            <span className="shrink-0 font-mono text-[11px] tabular-nums text-green-700 [[data-theme=dark]_&]:text-[#7cc995]">
              +{file.additions}
            </span>

            <span className="shrink-0 font-mono text-[11px] tabular-nums text-red-700 [[data-theme=dark]_&]:text-[#f28b82]">
              -{file.deletions}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function GitHubFilesViewer({
  url,
  kind,
  total,
}: GitHubFilesViewerProps) {
  const { files, loading, hasMore, error, loadMore, retry } = useGitHubFiles({
    url,
    kind,
  });
  const codeViewerRef = useRef<HTMLDivElement>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<"diff" | "before" | "after">("diff");

  useEffect(() => {
    if (!expanded) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
    }

    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [expanded]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();

    return term
      ? files.filter((file) => file.filename.toLowerCase().includes(term))
      : files;
  }, [files, query]);

  const index = visible.findIndex((file) => file.filename === selected);

  const active = index >= 0 ? visible[index] : undefined;

  function selectFile(filename: string) {
    setSelected(filename);
    setFocusRequest((value) => value + 1);
  }

  useEffect(() => {
    if (!focusRequest) return;

    const frame = requestAnimationFrame(() => {
      const element = codeViewerRef.current;
      if (!element) return;

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      element.focus({ preventScroll: true });
      element.scrollIntoView({
        behavior: reducedMotion ? "instant" : "smooth",
        block: "start",
        inline: "nearest",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);

  function navigate(offset: number) {
    const next = visible[index + offset];

    if (next) selectFile(next.filename);
  }

  return (
    <section
      data-code-viewer-expanded={expanded}
      aria-label="Visualizador de código do GitHub"
      className={
        expanded
          ? "not-prose fixed inset-0 z-[100] flex h-[100dvh] min-w-0 flex-col gap-2 overflow-y-auto overscroll-contain bg-background px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] font-sans"
          : "not-prose min-w-0 space-y-2 font-sans"
      }
    >
      <div className="flex items-center justify-between px-1">
        <h3 className="text-xs font-medium text-muted-foreground">
          Arquivos alterados
        </h3>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {files.length}
            {typeof total === "number" && total > files.length
              ? ` / ${total}`
              : ""}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={
              expanded ? "Restaurar visualizador" : "Expandir visualizador"
            }
            aria-pressed={expanded}
            title={expanded ? "Restaurar" : "Tela cheia"}
            onClick={() => setExpanded((value) => !value)}
            className="size-11 shrink-0"
          >
            {expanded ? (
              <Minimize2 className="size-4" />
            ) : (
              <Maximize2 className="size-4" />
            )}
          </Button>
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-border bg-card p-1.5">
        <div className="flex min-h-11 items-center gap-2 px-2">
          <Search
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />

          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar arquivos alterados"
            placeholder="Buscar arquivo..."
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />

          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Limpar busca"
              onClick={() => setQuery("")}
              className="size-11 shrink-0"
            >
              <X className="size-4" />
            </Button>
          )}
        </div>

        <div className="my-1 border-t border-border" />

        <FilePicker
          files={visible}
          selected={active?.filename}
          onSelect={selectFile}
        />

        {!visible.length && !loading && !error && (
          <p className="px-3 py-5 text-center text-xs text-muted-foreground">
            Nenhum arquivo encontrado.
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="space-y-2 text-xs">
          <p>{error}</p>
          <Button variant="outline" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      )}

      {loading && (
        <p role="status" className="px-2 py-3 text-xs text-muted-foreground">
          Carregando arquivos…
        </p>
      )}

      {hasMore && !loading && !error && (
        <Button
          type="button"
          variant="outline"
          onClick={loadMore}
          className="min-h-11 w-full"
        >
          Carregar mais arquivos
        </Button>
      )}

      {hasMore && query && (
        <p className="px-1 text-xs text-muted-foreground">
          A busca considera os arquivos já carregados.
        </p>
      )}

      {active && (
        <div
          ref={codeViewerRef}
          tabIndex={-1}
          role="region"
          aria-label={`Código de ${active.filename}`}
          className="min-w-0 scroll-mt-3 overflow-hidden rounded-xl border border-border bg-[#f6f6f6] outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 [[data-theme=dark]_&]:bg-[#252525]"
        >
          <div className="flex min-h-12 items-center gap-1 border-b border-border px-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={index <= 0}
              onClick={() => navigate(-1)}
              aria-label="Arquivo anterior"
              className="size-11 shrink-0"
            >
              <ChevronLeft className="size-4" />
            </Button>

            <div className="min-w-0 flex-1 text-center">
              <div className="flex min-w-0 items-center justify-center gap-1.5">
                <FileIcon path={active.filename} className="size-4 shrink-0" />
                <p
                  title={active.filename}
                  className="truncate text-xs font-medium"
                >
                  {active.filename.split("/").pop()}
                </p>
              </div>

              <p className="text-[10px] tabular-nums text-muted-foreground">
                {index + 1} de {visible.length}
              </p>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={index >= visible.length - 1}
              onClick={() => navigate(1)}
              aria-label="Próximo arquivo"
              className="size-11 shrink-0"
            >
              <ChevronRight className="size-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSelected(undefined)}
              aria-label="Fechar diff"
              className="size-11 shrink-0"
            >
              <X className="size-4" />
            </Button>
          </div>

          <div
            role="group"
            aria-label="Modo de visualização"
            className="grid grid-cols-3 gap-1 border-b border-border p-1.5"
          >
            {(
              [
                ["diff", "Diff"],
                ["before", "Antes"],
                ["after", "Depois"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={mode === value ? "secondary" : "ghost"}
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className="min-h-11"
              >
                {label}
              </Button>
            ))}
          </div>

          {mode === "diff" ? (
            <GitHubLazyDiff
              key={`${active.page}:${active.filename}`}
              url={url}
              kind={kind}
              file={active}
            />
          ) : (
            <GitHubFileContent
              key={`${active.page}:${active.filename}:${mode}`}
              url={url}
              kind={kind}
              file={active}
              side={mode}
              expanded={expanded}
            />
          )}
        </div>
      )}
    </section>
  );
}
