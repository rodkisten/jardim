import { parseCodeSymbols } from "./github-symbol-parser";

import type { SymbolRequest, SymbolResponse } from "./github-symbol-protocol";

self.addEventListener("message", (event: MessageEvent<SymbolRequest>) => {
  const { id, filename, contents } = event.data;

  let response: SymbolResponse;

  try {
    const started = performance.now();

    const symbols = parseCodeSymbols(filename, contents);

    response = {
      id,
      status: "ok",
      symbols,
      durationMs: performance.now() - started,
    };
  } catch {
    response = {
      id,
      status: "error",
      message: "Não foi possível analisar o arquivo.",
    };
  }

  self.postMessage(response);
});
