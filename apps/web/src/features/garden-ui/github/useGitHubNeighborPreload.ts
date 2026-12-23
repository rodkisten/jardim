import { useEffect, useRef } from "react";

import {
  isImmutableCommit,
  neighborCandidates,
  preloadBudget,
  type PreloadConnection,
} from "./github-preload-policy";

import { preloadGitHubPatch, type LazyFile } from "./useGitHubFiles";

import { recordPreviewMetric } from "./github-preview-metrics";

interface Options {
  url: string;
  kind: "commit" | "pull";
  files: readonly LazyFile[];
  index: number;
  mode: "diff" | "before" | "after";
}

interface NetworkNavigator extends Navigator {
  connection?: PreloadConnection & EventTarget;
}

function getBudget(): number {
  const connection = (navigator as NetworkNavigator).connection;

  return preloadBudget({
    online: navigator.onLine,
    visible: document.visibilityState === "visible",
    connection,
  });
}

async function preloadNeighbors(
  url: string,
  files: readonly LazyFile[],
  index: number,
  direction: number,
  signal: AbortSignal,
): Promise<void> {
  const candidates = neighborCandidates(files, index, direction, getBudget());

  for (const file of candidates) {
    if (signal.aborted || getBudget() === 0) {
      return;
    }

    recordPreviewMetric("preloadStarted");

    try {
      await preloadGitHubPatch({ url, kind: "commit" }, file, signal);

      if (!signal.aborted) {
        recordPreviewMetric("preloadCompleted");
      }
    } catch {
      recordPreviewMetric(
        signal.aborted ? "preloadCancelled" : "preloadFailed",
      );

      return;
    }
  }
}

export function useGitHubNeighborPreload({
  url,
  kind,
  files,
  index,
  mode,
}: Options): void {
  const previous = useRef({
    url,
    index,
    direction: 1,
  });

  useEffect(() => {
    const last = previous.current;

    const direction =
      last.url !== url || last.index < 0
        ? 1
        : Math.sign(index - last.index) || last.direction;

    previous.current = {
      url,
      index,
      direction,
    };

    if (
      mode !== "diff" ||
      index < 0 ||
      !isImmutableCommit(url, kind) ||
      getBudget() === 0
    ) {
      return;
    }

    const controller = new AbortController();

    const cancel = () => {
      controller.abort();
    };

    const onEnvironmentChange = () => {
      if (getBudget() === 0) cancel();
    };

    const connection = (navigator as NetworkNavigator).connection;

    const timer = window.setTimeout(() => {
      void preloadNeighbors(url, files, index, direction, controller.signal);
    }, 400);

    document.addEventListener("visibilitychange", onEnvironmentChange);

    window.addEventListener("offline", cancel);
    window.addEventListener("pagehide", cancel);

    connection?.addEventListener("change", onEnvironmentChange);

    return () => {
      window.clearTimeout(timer);
      cancel();

      document.removeEventListener("visibilitychange", onEnvironmentChange);

      window.removeEventListener("offline", cancel);
      window.removeEventListener("pagehide", cancel);

      connection?.removeEventListener("change", onEnvironmentChange);
    };
  }, [url, kind, files, index, mode]);
}
