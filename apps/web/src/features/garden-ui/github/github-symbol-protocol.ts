import type { CodeSymbol } from "./github-symbol-types";

export interface SymbolRequest {
  id: number;
  filename: string;
  contents: string;
}

export type SymbolResponse =
  | {
      id: number;
      status: "ok";
      symbols: CodeSymbol[];
      durationMs: number;
    }
  | {
      id: number;
      status: "error";
      message: string;
    };
