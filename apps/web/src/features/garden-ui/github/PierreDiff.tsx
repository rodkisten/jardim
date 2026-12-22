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

interface PierreDiffProps {
  patch: string;
  wrap?: boolean;
}

const virtualizerConfig = {
  overscrollSize: 600,
  intersectionObserverMargin: 300,
  resizeDebugging: false,
};

const baseOptions = {
  preferredHighlighter: "highlights",
  theme: "pierre-dark",
  diffStyle: "unified",
} satisfies NonNullable<PatchDiffProps<undefined, undefined>["options"]>;

const PierreDiff = memo(function PierreDiff({
  patch,
  wrap = false,
}: PierreDiffProps) {
  const virtualized = useMemo(
    () => shouldVirtualizePierrePatch(patch),
    [patch],
  );

  const options = useMemo<
    NonNullable<PatchDiffProps<undefined, undefined>["options"]>
  >(
    () => ({
      ...baseOptions,
      overflow: wrap ? "wrap" : "scroll",
    }),
    [wrap],
  );

  const diff = <PatchDiff patch={patch} options={options} />;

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

  return shouldUsePierreWorkers(patch) ? (
    <PierreWorkerProvider>{content}</PierreWorkerProvider>
  ) : (
    content
  );
});

export default PierreDiff;
