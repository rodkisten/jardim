import { useMemo, useRef, useState } from "react";
import { useGitHubFullscreen } from "./useGitHubFullscreen";

import { GitHubLazyDiff } from "./GitHubLazyDiff";
import { GitHubHistoryBar } from "./GitHubHistoryBar";
import { useGitHubNavigationHistory } from "./useGitHubNavigationHistory";
import { useGitHubHistoryShortcuts } from "./useGitHubHistoryShortcuts";
import { GitHubFileContent } from "./GitHubFileContent";
import { useGitHubFiles } from "./useGitHubFiles";
import { useGitHubNeighborPreload } from "./useGitHubNeighborPreload";

import { GitHubFileBrowser } from "./GitHubFileBrowser";
import { GitHubFilesFeedback } from "./GitHubFilesFeedback";
import { GitHubViewerHeader } from "./GitHubViewerHeader";
import {
  GitHubViewerToolbar,
  type GitHubViewerMode,
} from "./GitHubViewerToolbar";
import { useGitHubViewerEffects } from "./useGitHubViewerEffects";
import type { PierreNavigationMemory } from "./pierre-navigation-memory";

interface GitHubFilesViewerProps {
  url: string;
  kind: "commit" | "pull";
  total?: number;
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
  const [navigationMemory] = useState<PierreNavigationMemory>(() => new Map());
  const [focusRequest, setFocusRequest] = useState(0);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>();
  const { rootRef, expanded, closeFullscreen, toggleFullscreen } =
    useGitHubFullscreen();
  const [pickerOpen, setPickerOpen] = useState(true);
  const [mode, setMode] = useState<GitHubViewerMode>("diff");
  const navigation = useGitHubNavigationHistory();

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();

    return term
      ? files.filter((file) => file.filename.toLowerCase().includes(term))
      : files;
  }, [files, query]);

  const index = files.findIndex((file) => file.filename === selected);

  const active = index >= 0 ? files[index] : undefined;

  useGitHubNeighborPreload({
    url,
    kind,
    files,
    index,
    mode,
  });

  function selectFile(filename: string) {
    navigation.visit({ filename, mode });
    setSelected(filename);
    setPickerOpen(false);
    setFocusRequest((value) => value + 1);
  }

  function changeMode(nextMode: GitHubViewerMode) {
    if (selected) {
      navigation.visit({
        filename: selected,
        mode: nextMode,
      });
    }

    setMode(nextMode);
  }

  function jumpHistory(cursor: number) {
    const entry = navigation.history.entries[cursor];

    if (!entry) return;

    if (!files.some((file) => file.filename === entry.filename)) {
      return;
    }

    navigation.jump(cursor);
    setSelected(entry.filename);
    setMode(entry.mode);
    setPickerOpen(false);
    setFocusRequest((value) => value + 1);
  }

  const onHistoryKeyDown = useGitHubHistoryShortcuts({
    back: () => jumpHistory(navigation.history.cursor - 1),
    forward: () => jumpHistory(navigation.history.cursor + 1),
    canGoBack: navigation.canGoBack,
    canGoForward: navigation.canGoForward,
  });

  useGitHubViewerEffects(
    expanded,
    closeFullscreen,
    focusRequest,
    codeViewerRef,
  );

  function navigate(offset: number) {
    const next = files[index + offset];

    if (next) selectFile(next.filename);
  }

  return (
    <section
      ref={rootRef}
      onKeyDown={onHistoryKeyDown}
      data-code-viewer-expanded={expanded}
      aria-label="Visualizador de código do GitHub"
      className={
        expanded
          ? "not-prose fixed inset-0 z-[100] isolate flex h-[100dvh] min-w-0 flex-col gap-2 overflow-y-auto overscroll-contain bg-background px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] font-sans"
          : "not-prose min-w-0 space-y-2 font-sans"
      }
    >
      <GitHubViewerHeader
        count={files.length}
        total={total}
        expanded={expanded}
        onToggle={toggleFullscreen}
      />

      <GitHubHistoryBar history={navigation.history} onJump={jumpHistory} />

      <GitHubFileBrowser
        count={files.length}
        visible={visible}
        selected={active?.filename}
        pickerOpen={pickerOpen}
        query={query}
        loading={loading}
        error={error}
        onToggle={() => setPickerOpen((value) => !value)}
        onQueryChange={setQuery}
        onSelect={selectFile}
      />

      <GitHubFilesFeedback
        error={error}
        loading={loading}
        hasMore={hasMore}
        query={query}
        retry={retry}
        loadMore={loadMore}
      />

      {active && (
        <div
          ref={codeViewerRef}
          tabIndex={-1}
          role="region"
          aria-label={`Código de ${active.filename}`}
          className="min-w-0 scroll-mt-3 rounded-xl border border-border bg-[#f6f6f6] outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 [[data-theme=dark]_&]:bg-[#252525]"
        >
          <GitHubViewerToolbar
            filename={active.filename}
            index={index}
            count={files.length}
            mode={mode}
            onPrevious={() => navigate(-1)}
            onNext={() => navigate(1)}
            onClose={() => {
              setSelected(undefined);
              setPickerOpen(true);
            }}
            onModeChange={changeMode}
          />

          {mode === "diff" ? (
            <GitHubLazyDiff
              key={`${active.page}:${active.filename}`}
              navigationMemory={navigationMemory}
              expanded={expanded}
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
              navigationMemory={navigationMemory}
            />
          )}
        </div>
      )}
    </section>
  );
}
