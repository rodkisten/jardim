import { useEffect, useState } from "react";
import { GitHubDiff } from "./GitHubDiff";
import {
  loadGitHubContent,
  loadGitHubPatch,
  type LazyFile,
} from "./useGitHubFiles";
import type { PierreRevisionPair } from "./PierreDiff";

import type { PierreNavigationMemory } from "./pierre-navigation-memory";

interface Props {
  navigationMemory?: PierreNavigationMemory;
  expanded?: boolean;
  url: string;
  kind: "commit" | "pull";
  file: LazyFile;
}

export function GitHubLazyDiff({
  url,
  kind,
  file,
  navigationMemory,
  expanded,
}: Props) {
  const [result, setResult] = useState<{
    patch: string | null;
    truncated: boolean;
  }>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [contextAttempt, setContextAttempt] = useState(0);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState("");
  const [revisions, setRevisions] = useState<PierreRevisionPair>();

  useEffect(() => {
    if (contextAttempt === 0) return;

    const controller = new AbortController();
    const target = { url, kind };

    Promise.all([
      loadGitHubContent(target, file, "before", controller.signal),
      loadGitHubContent(target, file, "after", controller.signal),
    ])
      .then(([before, after]) => {
        if (controller.signal.aborted) return;

        if (
          (before.status !== "ok" && before.status !== "absent") ||
          (after.status !== "ok" && after.status !== "absent")
        ) {
          throw new Error("Contexto completo indisponível para este arquivo.");
        }

        setRevisions({
          before: {
            name: before.status === "ok" ? before.filename : file.filename,
            contents: before.status === "ok" ? before.contents : "",
          },
          after: {
            name: after.status === "ok" ? after.filename : file.filename,
            contents: after.status === "ok" ? after.contents : "",
          },
        });
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setContextError(
            cause instanceof Error
              ? cause.message
              : "Falha ao carregar contexto.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setContextLoading(false);
        }
      });

    return () => controller.abort();
  }, [url, kind, file, contextAttempt]);

  function loadContext() {
    if (contextLoading || revisions) return;

    setContextError("");
    setContextLoading(true);
    setContextAttempt((value) => value + 1);
  }

  useEffect(() => {
    const controller = new AbortController();

    loadGitHubPatch({ url, kind }, file, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setResult(value);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error ? cause.message : "Falha ao carregar diff.",
          );
        }
      });

    return () => controller.abort();
  }, [url, kind, file, attempt]);

  if (error) {
    return (
      <div role="alert" className="space-y-2 p-4 text-xs">
        <p>{error}</p>
        <button
          type="button"
          className="min-h-11 rounded-md bg-muted px-3"
          onClick={() => {
            setError("");
            setAttempt((value) => value + 1);
          }}
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!result) {
    return (
      <div role="status" className="space-y-2 p-4">
        <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <p className="text-xs text-muted-foreground">Carregando alterações…</p>
      </div>
    );
  }

  if (!result.patch) {
    return (
      <p className="p-4 text-xs text-muted-foreground">
        {result.truncated
          ? "Diff muito grande. Consulte o arquivo no GitHub."
          : "Diff indisponível no GitHub para este arquivo."}
      </p>
    );
  }

  return (
    <GitHubDiff
      filename={file.filename}
      navigationMemory={navigationMemory}
      navigationKey={JSON.stringify([
        url,
        kind,
        file.filename,
        "diff",
        result.patch,
        revisions ?? null,
      ])}
      expanded={expanded}
      patch={result.patch}
      revisions={revisions}
      contextLoading={contextLoading}
      contextError={contextError}
      onLoadContext={loadContext}
    />
  );
}
