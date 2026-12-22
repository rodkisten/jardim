import { pierreTheme } from "./pierre-theme";
import {
  WorkerPoolContextProvider,
  type WorkerInitializationRenderOptions,
  type WorkerPoolOptions,
} from "@pierre/diffs/react";
import { useMemo, type ReactNode } from "react";

import {
  PIERRE_AST_CACHE_SIZE,
  PIERRE_MAIN_THREAD_CHARACTERS,
  resolvePierrePoolSize,
} from "./pierre-policy";

const highlighterOptions = {
  theme: pierreTheme,
  preferredHighlighter: "highlights",
} satisfies WorkerInitializationRenderOptions;

let workerErrorReported = false;

function createWorker(): Worker {
  return new Worker(new URL("./pierre.worker.ts", import.meta.url), {
    type: "module",
  });
}

function reportWorkerError(event: Event) {
  event.preventDefault();

  if (workerErrorReported) {
    return;
  }

  workerErrorReported = true;

  console.warn("[garden:pierre] Worker unavailable; native fallback enabled");
}

export function PierreWorkerProvider({ children }: { children: ReactNode }) {
  const poolOptions = useMemo<WorkerPoolOptions>(
    () => ({
      workerFactory: createWorker,
      poolSize: resolvePierrePoolSize(
        typeof navigator === "undefined"
          ? undefined
          : navigator.hardwareConcurrency,
      ),
      workerInitializationTimeout: 8_000,
      totalASTLRUCacheSize: PIERRE_AST_CACHE_SIZE,
      mainThreadMaxCharacters: PIERRE_MAIN_THREAD_CHARACTERS,
      onWorkerError: reportWorkerError,
    }),
    [],
  );

  if (typeof Worker === "undefined") {
    return <>{children}</>;
  }

  return (
    <WorkerPoolContextProvider
      poolOptions={poolOptions}
      highlighterOptions={highlighterOptions}
    >
      {children}
    </WorkerPoolContextProvider>
  );
}
