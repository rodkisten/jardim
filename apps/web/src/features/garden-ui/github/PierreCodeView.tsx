import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  lazy,
  Suspense,
  useState,
} from "react";
import {
  CodeView,
  type CodeViewHandle,
  type CodeViewProps,
} from "@pierre/diffs/react";

import { Braces, Search } from "lucide-react";

import { Button } from "../../../components/ui/button";
import { PierreWorkerProvider } from "./PierreWorkerProvider";
import { pierreTheme } from "./pierre-theme";
import { usePierreTheme } from "./usePierreTheme";
import { usePierreNavigation } from "./usePierreNavigation";
import { usePierreFullscreenContinuity } from "./usePierreFullscreenContinuity";
import type { PierreNavigationMemory } from "./pierre-navigation-memory";

const GitHubSymbolPanel = lazy(() =>
  import("./GitHubSymbolPanel").then((module) => ({
    default: module.GitHubSymbolPanel,
  })),
);

type NativeItems = NonNullable<CodeViewProps<undefined, undefined>["items"]>;

interface Props {
  items: NativeItems;
  symbolSource?: {
    filename: string;
    contents: string;
  };
  wrap: boolean;
  expanded: boolean;
  workers: boolean;
  diffMode?: "unified" | "split";
  expandContext?: boolean;
  navigationMemory: PierreNavigationMemory;
  navigationKey: string;
}

export function PierreCodeView({
  items,
  symbolSource,
  wrap,
  expanded,
  workers,
  diffMode,
  expandContext = false,
  navigationMemory,
  navigationKey,
}: Props) {
  const themeType = usePierreTheme();
  const [symbolsOpen, setSymbolsOpen] = useState(false);

  const supportsSymbols =
    symbolSource && /\.(?:[cm]?[jt]s|[jt]sx)$/i.test(symbolSource.filename);

  const viewerRef = useRef<CodeViewHandle<undefined, undefined>>(null);

  const rootRef = useRef<HTMLDivElement>(null);

  const navigation = usePierreNavigation(
    viewerRef,
    navigationMemory,
    navigationKey,
  );

  usePierreFullscreenContinuity(viewerRef, expanded, navigationKey);

  const options = useMemo(
    () => ({
      preferredHighlighter: "highlights" as const,
      theme: pierreTheme,
      themeType,
      disableFileHeader: true,
      enableLineSelection: true,
      diffStyle: diffMode ?? "unified",
      expandUnchanged: expandContext,
      expansionLineCount: 20,
      collapsedContextThreshold: 8,
      overflow: wrap ? ("wrap" as const) : ("scroll" as const),
    }),
    [themeType, wrap, diffMode, expandContext],
  );

  function jumpToSymbol(line: number) {
    const item = items[0];

    if (!item || item.type !== "file") return;

    setSymbolsOpen(false);

    requestAnimationFrame(() => {
      viewerRef.current?.scrollToAnchor(
        {
          type: "line",
          id: item.id,
          lineNumber: line,
          side: undefined,
          viewportOffset: 16,
        },
        "instant",
      );

      rootRef.current?.focus({
        preventScroll: true,
      });
    });
  }

  const openSearch = useCallback(() => {
    viewerRef.current?.openSearch();
  }, []);

  useEffect(() => {
    const root = rootRef.current;

    if (!root) return;

    function onKeyDown(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "f"
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      openSearch();
    }

    root.addEventListener("keydown", onKeyDown);

    return () => {
      root.removeEventListener("keydown", onKeyDown);
    };
  }, [openSearch]);

  const content = (
    <CodeView
      ref={viewerRef}
      items={items}
      onScroll={navigation.onScroll}
      onSelectedLinesChange={navigation.onSelectedLinesChange}
      options={options}
      disableWorkerPool={!workers}
      className={
        expanded
          ? "h-[max(240px,calc(100dvh-15rem))] min-w-0 overflow-auto overscroll-contain"
          : "h-[min(65dvh,720px)] min-w-0 overflow-auto overscroll-contain"
      }
    />
  );

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      data-pierre-theme={themeType}
      aria-label="Visualizador de código"
      className="
        min-w-0 overflow-hidden outline-none
        bg-[#f6f6f6] font-mono
        data-[pierre-theme=dark]:bg-[#252525]
        [--diffs-font-size:13px]
        [--diffs-line-height:21px]
        [--diffs-tab-size:2]
        [--diffs-bg-buffer-override:#f6f6f6]
        data-[pierre-theme=dark]:[--diffs-bg-buffer-override:#252525]
        [--diffs-addition-color-override:#16a34a]
        [--diffs-deletion-color-override:#dc2626]
        data-[pierre-theme=dark]:[--diffs-addition-color-override:#7cc995]
        data-[pierre-theme=dark]:[--diffs-deletion-color-override:#f28b82]
        [--diffs-dark-bg:#252525]
        [--diffs-light-bg:#f6f6f6]
        [--diffs-fg-number-override:var(--muted-foreground)]
        [--diffs-bg-separator-override:#e9e9e9]
        data-[pierre-theme=dark]:[--diffs-bg-separator-override:#303030]
      "
    >
      <div className="flex min-h-11 items-center justify-between border-b border-border px-2 font-sans">
        <span className="px-1 text-[11px] text-muted-foreground">
          {diffMode ? "Alterações" : "Código-fonte"}
        </span>

        <div className="flex items-center gap-1">
          {supportsSymbols && (
            <Button
              type="button"
              variant="ghost"
              aria-pressed={symbolsOpen}
              onClick={() => setSymbolsOpen((value) => !value)}
              className="min-h-10 gap-2 text-xs"
            >
              <Braces className="size-4" />
              Símbolos
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            onClick={openSearch}
            className="min-h-10 gap-2 text-xs"
            aria-label="Buscar no código"
            title="Buscar no código (Ctrl/Cmd + F)"
          >
            <Search className="size-4" />
            Buscar
            <kbd className="hidden rounded border border-border px-1 text-[10px] text-muted-foreground sm:inline">
              Ctrl/⌘ F
            </kbd>
          </Button>
        </div>
      </div>

      {symbolsOpen && supportsSymbols && symbolSource && (
        <Suspense
          fallback={
            <p className="p-3 text-xs text-muted-foreground">
              Carregando símbolos…
            </p>
          }
        >
          <GitHubSymbolPanel
            filename={symbolSource.filename}
            contents={symbolSource.contents}
            onSelect={jumpToSymbol}
          />
        </Suspense>
      )}

      {workers ? (
        <PierreWorkerProvider>{content}</PierreWorkerProvider>
      ) : (
        content
      )}
    </div>
  );
}
