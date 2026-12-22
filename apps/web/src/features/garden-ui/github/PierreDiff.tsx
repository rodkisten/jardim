import {
  PatchDiff,
  Virtualizer,
  type PatchDiffProps,
} from "@pierre/diffs/react";
import { memo, useMemo } from "react";
import { PierreWorkerProvider } from "./PierreWorkerProvider";
import {
  shouldVirtualizePierrePatch,
  shouldUsePierreWorkers,
} from "./pierre-policy";
import { pierreTheme } from "./pierre-theme";
import { usePierreTheme } from "./usePierreTheme";

interface PierreDiffProps {
  patch: string;
  wrap?: boolean;
}

type DiffOptions = NonNullable<PatchDiffProps<undefined, undefined>["options"]>;

const virtualizerConfig = {
  overscrollSize: 600,
  intersectionObserverMargin: 300,
  resizeDebugging: false,
};

const baseOptions = {
  preferredHighlighter: "highlights",
  theme: pierreTheme,
  diffStyle: "unified",
  disableFileHeader: true,
} satisfies DiffOptions;

const PierreDiff = memo(function PierreDiff({
  patch,
  wrap = false,
}: PierreDiffProps) {
  const themeType = usePierreTheme();

  const virtualized = useMemo(
    () => shouldVirtualizePierrePatch(patch),
    [patch],
  );

  const useWorkers = useMemo(() => shouldUsePierreWorkers(patch), [patch]);

  const options = useMemo<DiffOptions>(
    () => ({
      ...baseOptions,
      themeType,
      overflow: wrap ? "wrap" : "scroll",
    }),
    [themeType, wrap],
  );

  const diff = (
    <PatchDiff
      patch={patch}
      options={options}
      disableWorkerPool={!useWorkers}
      className="block min-w-0"
    />
  );

  const content = virtualized ? (
    <Virtualizer
      config={virtualizerConfig}
      className="h-[min(65dvh,720px)] min-w-0 overflow-auto overscroll-contain"
      contentClassName="min-w-0"
    >
      {diff}
    </Virtualizer>
  ) : (
    diff
  );

  return (
    <div
      data-pierre-theme={themeType}
      className="
        min-w-0 bg-background font-mono
        [--diffs-font-size:12px]
        [--diffs-line-height:20px]
        [--diffs-tab-size:2]
        [--diffs-dark-bg:var(--background)]
        [--diffs-light-bg:var(--background)]
        [--diffs-fg-number-override:var(--muted-foreground)]
        [--diffs-bg-separator-override:var(--muted)]
        [--diffs-bg-buffer-override:var(--background)]
        [--diffs-addition-color-override:#16a34a]
        [--diffs-deletion-color-override:#dc2626]
        data-[pierre-theme=dark]:[--diffs-addition-color-override:#4ade80]
        data-[pierre-theme=dark]:[--diffs-deletion-color-override:#f87171]
      "
    >
      {useWorkers ? (
        <PierreWorkerProvider>{content}</PierreWorkerProvider>
      ) : (
        content
      )}
    </div>
  );
});

export default PierreDiff;
