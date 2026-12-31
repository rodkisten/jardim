import { useEffect, useState } from "react";

import type { CodeSymbol } from "./github-symbol-types";

import { recordSymbolMetric } from "./github-symbol-metrics";
import {
  requestGitHubSymbols,
  subscribeSymbolInvalidation,
} from "./github-symbol-runtime";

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

const loading: SymbolState = { status: "loading" };

export function useGitHubSymbols(
  filename: string,
  contents: string,
): SymbolState {
  const [completed, setCompleted] = useState<CompletedAnalysis>();

  useEffect(() => {
    let active = true;
    let settled = false;

    function publish(state: SymbolState): void {
      settled = true;

      if (active) setCompleted({ filename, contents, state });
    }

    const unsubscribe = subscribeSymbolInvalidation(() => {
      active = false;
      setCompleted({
        filename,
        contents,
        state: {
          status: "error",
          message: "Análise invalidada. Reabra o arquivo.",
        },
      });
    });

    requestGitHubSymbols(filename, contents).then(publish, (error: unknown) => {
      publish({
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Falha na análise de símbolos.",
      });
    });

    return () => {
      active = false;
      unsubscribe();

      if (!settled) recordSymbolMetric("cancelled");
    };
  }, [filename, contents]);

  if (completed?.filename !== filename || completed.contents !== contents) {
    return loading;
  }

  return completed.state;
}
