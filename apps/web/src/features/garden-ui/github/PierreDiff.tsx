import { memo, useMemo } from "react";
import { PatchDiff } from "@pierre/diffs/react";

interface PierreDiffProps {
  patch: string;
  wrap?: boolean;
}

const PierreDiff = memo(function PierreDiff({
  patch,
  wrap = false,
}: PierreDiffProps) {
  const options = useMemo(
    () =>
      ({
        preferredHighlighter: "highlights",
        theme: "pierre-dark",
        diffStyle: "unified",
        overflow: wrap ? "wrap" : "scroll",
      }) as const,
    [wrap],
  );

  return <PatchDiff patch={patch} options={options} />;
});

export default PierreDiff;
