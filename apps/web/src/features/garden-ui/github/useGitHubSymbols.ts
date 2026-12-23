import { useEffect, useState } from "react";

import type { CodeSymbol } from "./github-symbol-types";
import type { SymbolRequest, SymbolResponse } from "./github-symbol-protocol";

type SymbolState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ok";
      symbols: CodeSymbol[];
      durationMs: number;
    };

interface CompletedAnalysis {
  filename: string;
  contents: string;
  state: SymbolState;
}

const loading: SymbolState = {
  status: "loading",
};

function analyzeSymbols(
  filename: string,
  contents: string,
  publish: (state: SymbolState) => void,
): () => void {
  let worker: Worker | undefined;
  let active = true;
  let timeout: number | undefined;

  function dispose() {
    active = false;

    if (timeout !== undefined) {
      window.clearTimeout(timeout);
    }

    worker?.terminate();
    worker = undefined;
  }

  function complete(state: SymbolState) {
    if (!active) return;

    dispose();
    publish(state);
  }

  function fail(message: string) {
    complete({
      status: "error",
      message,
    });
  }

  try {
    worker = new Worker(new URL("./github-symbol.worker.ts", import.meta.url), {
      type: "module",
    });

    worker.onmessage = (event: MessageEvent<SymbolResponse>) => {
      if (event.data.id !== 1) return;

      complete(event.data);
    };

    worker.onerror = () => {
      fail("Falha ao inicializar o Oxc WASM.");
    };

    worker.onmessageerror = () => {
      fail("Resposta inválida do Worker de símbolos.");
    };

    timeout = window.setTimeout(() => {
      fail("Tempo limite da análise de símbolos.");
    }, 15_000);

    const request: SymbolRequest = {
      id: 1,
      filename,
      contents,
    };

    worker.postMessage(request);
  } catch {
    queueMicrotask(() => {
      fail("O Worker de símbolos está indisponível.");
    });
  }

  return dispose;
}

export function useGitHubSymbols(
  filename: string,
  contents: string,
): SymbolState {
  const [completed, setCompleted] = useState<CompletedAnalysis>();

  useEffect(
    () =>
      analyzeSymbols(filename, contents, (state) => {
        setCompleted({
          filename,
          contents,
          state,
        });
      }),
    [filename, contents],
  );

  if (completed?.filename !== filename || completed.contents !== contents) {
    return loading;
  }

  return completed.state;
}
