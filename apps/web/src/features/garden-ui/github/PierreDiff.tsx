import { PatchDiff } from "@pierre/diffs/react";

interface PierreDiffProps {
  patch: string;
  wrap?: boolean;
}

export default function PierreDiff({ patch, wrap = false }: PierreDiffProps) {
  return (
    <PatchDiff
      patch={patch}
      options={{
        preferredHighlighter: "highlights",
        theme: "pierre-dark",
        diffStyle: "unified",
        overflow: wrap ? "wrap" : "scroll",
      }}
    />
  );
}
