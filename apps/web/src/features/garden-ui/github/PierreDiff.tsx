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
  mode?: "unified" | "split";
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
  disableFileHeader: true,
} satisfies DiffOptions;

const PierreDiff = memo(function PierreDiff({
  patch,
  wrap = false,
  mode = "unified",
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
      diffStyle: mode,
      themeType,
      overflow: wrap ? "wrap" : "scroll",
    }),
    [themeType, wrap, mode],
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
        min-w-0 overflow-hidden font-mono bg-[#f6f6f6] data-[pierre-theme=dark]:bg-[#252525]
        [--diffs-font-size:13px]
        [--diffs-line-height:21px]
        [--diffs-tab-size:2]
        [--diffs-dark-bg:#252525]
        [--diffs-light-bg:#f6f6f6]
        [--diffs-fg-number-override:var(--muted-foreground)]
        [--diffs-bg-separator-override:#e9e9e9]
        data-[pierre-theme=dark]:[--diffs-bg-separator-override:#303030]
        [--diffs-bg-buffer-override:#f6f6f6]
        data-[pierre-theme=dark]:[--diffs-bg-buffer-override:#252525]
        [--diffs-addition-color-override:#16a34a]
        [--diffs-deletion-color-override:#dc2626]
        data-[pierre-theme=dark]:[--diffs-addition-color-override:#7cc995]
        data-[pierre-theme=dark]:[--diffs-deletion-color-override:#f28b82]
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
