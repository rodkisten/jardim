import { lazy, Suspense, useEffect, useState } from "react";
import { Copy, WrapText } from "lucide-react";
import { Button } from "../../../components/ui/button";
import {
  loadGitHubContent,
  type GitHubContentResult,
  type LazyFile,
} from "./useGitHubFiles";

import {
  pierreNavigationKey,
  type PierreNavigationMemory,
} from "./pierre-navigation-memory";

const PierreFile = lazy(() => import("./PierreFile"));

interface Props {
  url: string;
  kind: "commit" | "pull";
  file: LazyFile;
  side: "before" | "after";
  expanded: boolean;
  navigationMemory: PierreNavigationMemory;
}

const messages = {
  absent: "O arquivo não existe nesta revisão.",
  unsupported: "Arquivo binário, grande demais ou não suportado.",
  revision_unavailable: "Não foi possível resolver a revisão.",
};

export function GitHubFileContent({
  url,
  kind,
  file,
  side,
  expanded,
  navigationMemory,
}: Props) {
  const [result, setResult] = useState<GitHubContentResult>();

  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    loadGitHubContent({ url, kind }, file, side, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setResult(value);
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Falha ao carregar arquivo.",
          );
        }
      });

    return () => controller.abort();
  }, [url, kind, file, side, attempt]);

  if (error) {
    return (
      <div role="alert" className="space-y-2 p-4 text-xs">
        <p>{error}</p>
        <Button
          variant="outline"
          onClick={() => {
            setError("");
            setAttempt((value) => value + 1);
          }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (!result) {
    return (
      <div role="status" className="space-y-2 p-4">
        <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <p className="text-xs text-muted-foreground">
          Carregando arquivo completo…
        </p>
      </div>
    );
  }

  if (result.status !== "ok") {
    return (
      <p className="p-4 text-xs text-muted-foreground">
        {messages[result.status]}
      </p>
    );
  }

  return (
    <div className="min-w-0">
      <div className="flex min-h-12 items-center gap-2 border-b border-border px-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-xs">{result.sha.slice(0, 7)}</p>
          <p className="text-[10px] text-muted-foreground">
            {result.contents.split("\n").length} linhas
            {" · "}
            {(result.size / 1024).toFixed(1)} KB
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Quebrar linhas"
          aria-pressed={wrap}
          onClick={() => setWrap((value) => !value)}
          className="size-11"
        >
          <WrapText className="size-4" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={copied ? "Copiado" : "Copiar arquivo"}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(result.contents);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
          className="size-11"
        >
          <Copy className="size-4" />
        </Button>
      </div>

      <Suspense
        fallback={
          <pre className="overflow-auto p-3 text-xs">{result.contents}</pre>
        }
      >
        <PierreFile
          filename={result.filename}
          contents={result.contents}
          wrap={wrap}
          expanded={expanded}
          navigationMemory={navigationMemory}
          navigationKey={pierreNavigationKey(
            url,
            kind,
            file.filename,
            side,
            result.sha,
          )}
        />
      </Suspense>
    </div>
  );
}
