import { parseDiffFromFile, parsePatchFiles } from "@pierre/diffs";
import type { CodeViewProps } from "@pierre/diffs/react";
import { memo, useMemo, useState } from "react";

import { PierreCodeView } from "./PierreCodeView";
import { usePierreDiffIdentity } from "./usePierreDiffIdentity";
import { shouldUsePierreWorkers } from "./pierre-policy";
import type { PierreNavigationMemory } from "./pierre-navigation-memory";

export type PierreRevisionPair = {
  before: { name: string; contents: string };
  after: { name: string; contents: string };
};

interface PierreDiffProps {
  revisions?: PierreRevisionPair;
  expandContext?: boolean;
  patch: string;
  wrap?: boolean;
  mode?: "unified" | "split";
  expanded?: boolean;
  navigationMemory?: PierreNavigationMemory;
  navigationKey?: string;
}

type NativeItems = NonNullable<CodeViewProps<undefined, undefined>["items"]>;

function buildDiffItems(
  patch: string,
  revisions?: PierreRevisionPair,
): NativeItems {
  const files = revisions
    ? [parseDiffFromFile(revisions.before, revisions.after)]
    : parsePatchFiles(patch).flatMap((entry) => entry.files);

  if (files.length === 0) {
    throw new Error("Nenhum diff válido encontrado.");
  }

  return files.map((fileDiff, index) => ({
    id: `${index}:${fileDiff.name}`,
    type: "diff",
    fileDiff,
  }));
}

const PierreDiff = memo(function PierreDiff({
  patch,
  wrap = false,
  mode = "unified",
  revisions,
  expandContext = false,
  expanded = false,
  navigationMemory,
  navigationKey,
}: PierreDiffProps) {
  const [localMemory] = useState<PierreNavigationMemory>(() => new Map());

  const identity = usePierreDiffIdentity(navigationKey);

  const items = useMemo(
    () => buildDiffItems(patch, revisions),
    [patch, revisions],
  );

  const workers = useMemo(
    () =>
      shouldUsePierreWorkers(patch) ||
      (!!revisions &&
        shouldUsePierreWorkers(
          revisions.before.contents + revisions.after.contents,
        )),
    [patch, revisions],
  );

  if (identity.status === "pending") {
    return (
      <div role="status" className="space-y-2 p-4">
        <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <p className="text-xs text-muted-foreground">
          Preparando visualização…
        </p>
      </div>
    );
  }

  const memory =
    identity.status === "ready"
      ? (navigationMemory ?? localMemory)
      : localMemory;

  const key = identity.status === "ready" ? identity.digest : "local-diff";

  return (
    <PierreCodeView
      key={key}
      items={items}
      wrap={wrap}
      expanded={expanded}
      workers={workers}
      diffMode={mode}
      expandContext={expandContext}
      navigationMemory={memory}
      navigationKey={key}
    />
  );
});

export default PierreDiff;
