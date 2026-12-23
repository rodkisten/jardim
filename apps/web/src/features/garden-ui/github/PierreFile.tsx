import { File, Virtualizer } from "@pierre/diffs/react";
import { memo, useMemo } from "react";
import { PierreWorkerProvider } from "./PierreWorkerProvider";
import {
  shouldVirtualizePierrePatch,
  shouldUsePierreWorkers,
} from "./pierre-policy";
import { pierreTheme } from "./pierre-theme";
import { usePierreTheme } from "./usePierreTheme";

interface Props {
  filename: string;
  contents: string;
  wrap: boolean;
  expanded: boolean;
}

const PierreFile = memo(function PierreFile({
  filename,
  contents,
  wrap,
  expanded,
}: Props) {
  const themeType = usePierreTheme();

  const file = useMemo(
    () => ({ name: filename, contents }),
    [filename, contents],
  );

  const virtualized = useMemo(
    () => shouldVirtualizePierrePatch(contents),
    [contents],
  );

  const workers = useMemo(() => shouldUsePierreWorkers(contents), [contents]);

  const options = useMemo(
    () => ({
      preferredHighlighter: "highlights" as const,
      theme: pierreTheme,
      themeType,
      disableFileHeader: true,
      overflow: wrap ? ("wrap" as const) : ("scroll" as const),
    }),
    [themeType, wrap],
  );

  const rendered = (
    <File
      file={file}
      options={options}
      disableWorkerPool={!workers}
      className="block min-w-0"
    />
  );

  const content = virtualized ? (
    <Virtualizer
      config={{
        overscrollSize: 600,
        intersectionObserverMargin: 300,
        resizeDebugging: false,
      }}
      className={
        expanded
          ? "h-[calc(100dvh-12rem)] min-w-0 overflow-auto"
          : "h-[min(65dvh,720px)] min-w-0 overflow-auto"
      }
      contentClassName="min-w-0"
    >
      {rendered}
    </Virtualizer>
  ) : (
    rendered
  );

  return (
    <div
      data-pierre-theme={themeType}
      className="
        min-w-0 overflow-hidden font-mono
        bg-[#f6f6f6]
        data-[pierre-theme=dark]:bg-[#252525]
        [--diffs-font-size:13px]
        [--diffs-line-height:21px]
        [--diffs-tab-size:2]
        [--diffs-dark-bg:#252525]
        [--diffs-light-bg:#f6f6f6]
        [--diffs-fg-number-override:var(--muted-foreground)]
      "
    >
      {workers ? (
        <PierreWorkerProvider>{content}</PierreWorkerProvider>
      ) : (
        content
      )}
    </div>
  );
});

export default PierreFile;
