import { useEffect, useState } from "react";
import { withGitHubPreviewCache } from "./github-preview-client-cache";
import type { GitHubFileChangeData } from "./GitHubFileChange";

export type LazyFile = GitHubFileChangeData & {
  page: number;
};

type FilePage = {
  files: LazyFile[];
  hasMore: boolean;
};

type PatchResult = {
  patch: string | null;
  truncated: boolean;
};

type Target = {
  url: string;
  kind: "commit" | "pull";
};

async function requestNetwork<T>(
  target: Target,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const query = new URLSearchParams({
    ...target,
    ...params,
  });

  const response = await fetch(`/v2/github-preview?${query}`, {
    cache: "no-store",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? "Limite do GitHub atingido. Aguarde antes de tentar novamente."
        : `Falha ao consultar GitHub (HTTP ${response.status}).`,
    );
  }

  return response.json() as Promise<T>;
}

function request<T>(
  target: Target,
  params: Record<string, string>,
  signal?: AbortSignal,
  intent: "foreground" | "preload" = "foreground",
): Promise<T> {
  return withGitHubPreviewCache(
    target,
    params,
    (sharedSignal) => requestNetwork<T>(target, params, sharedSignal),
    signal,
    intent,
  );
}

export function useGitHubFiles({ url, kind }: Target) {
  const [files, setFiles] = useState<LazyFile[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    request<FilePage>(
      { url, kind },
      { mode: "files", page: String(page) },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;

        setFiles((previous) => {
          const merged = new Map(previous.map((file) => [file.filename, file]));

          for (const file of result.files) {
            merged.set(file.filename, file);
          }

          return [...merged.values()];
        });

        setHasMore(result.hasMore);
        setError("");
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Falha ao carregar arquivos.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [url, kind, page, attempt]);

  function loadMore() {
    if (loading || !hasMore || error) return;
    setLoading(true);
    setPage((value) => value + 1);
  }

  function retry() {
    if (loading) return;
    setLoading(true);
    setError("");
    setAttempt((value) => value + 1);
  }

  return { files, hasMore, loading, error, loadMore, retry };
}

export function loadGitHubPatch(
  target: Target,
  file: LazyFile,
  signal?: AbortSignal,
) {
  return request<PatchResult>(
    target,
    {
      mode: "patch",
      page: String(file.page),
      filename: file.filename,
    },
    signal,
  );
}

export type GitHubContentResult =
  | {
      status: "ok";
      filename: string;
      sha: string;
      contents: string;
      size: number;
    }
  | {
      status: "absent" | "unsupported" | "revision_unavailable";
    };

export function loadGitHubContent(
  target: Target,
  file: LazyFile,
  side: "before" | "after",
  signal?: AbortSignal,
) {
  return request<GitHubContentResult>(
    target,
    {
      mode: "content",
      page: String(file.page),
      filename: file.filename,
      side,
    },
    signal,
  );
}

export function preloadGitHubPatch(
  target: Target,
  file: LazyFile,
  signal: AbortSignal,
) {
  return request<PatchResult>(
    target,
    {
      mode: "patch",
      page: String(file.page),
      filename: file.filename,
    },
    signal,
    "preload",
  );
}
