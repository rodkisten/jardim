import { useEffect, useState } from "react";
import { GitHubDiff } from "./GitHubDiff";
import { loadGitHubPatch, type LazyFile } from "./useGitHubFiles";

interface Props {
  url: string;
  kind: "commit" | "pull";
  file: LazyFile;
}

export function GitHubLazyDiff({ url, kind, file }: Props) {
  const [result, setResult] = useState<{
    patch: string | null;
    truncated: boolean;
  }>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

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
  }, [url, kind, file.filename, file.page, attempt]);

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

  return <GitHubDiff filename={file.filename} patch={result.patch} />;
}
