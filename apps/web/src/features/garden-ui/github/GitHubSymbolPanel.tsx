import { useMemo, useState } from "react";
import {
  Braces,
  Box,
  Layers,
  Search,
  Variable,
  LoaderCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
} from "lucide-react";

import { Button } from "../../../components/ui/button";
import { useGitHubSymbols } from "./useGitHubSymbols";
import type { SymbolKind } from "./github-symbol-types";

interface Props {
  filename: string;
  contents: string;
  onSelect: (line: number) => void;
}

const icons = {
  function: Braces,
  class: Box,
  interface: Layers,
  type: Layers,
  variable: Variable,
  method: Braces,
  enum: Layers,
  import: ArrowDownToLine,
  export: ArrowUpFromLine,
} satisfies Record<SymbolKind, typeof Braces>;

export function GitHubSymbolPanel({ filename, contents, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const state = useGitHubSymbols(filename, contents);

  const visible = useMemo(() => {
    if (state.status !== "ok") return [];

    const term = query.trim().toLowerCase();

    return state.symbols.filter(
      (symbol) =>
        !term ||
        symbol.name.toLowerCase().includes(term) ||
        symbol.kind.includes(term),
    );
  }, [state, query]);

  if (state.status === "loading") {
    return (
      <div
        role="status"
        className="flex items-center gap-2 p-3 text-xs text-muted-foreground"
      >
        <LoaderCircle className="size-4 animate-spin" />
        Analisando símbolos com Oxc…
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <p role="alert" className="p-3 text-xs text-muted-foreground">
        {state.message}
      </p>
    );
  }

  return (
    <section
      aria-label="Símbolos do arquivo"
      className="min-w-0 space-y-2 border-b border-border p-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium">Símbolos</span>

        <span className="text-[10px] tabular-nums text-muted-foreground">
          {visible.length}/{state.symbols.length}
          {" · "}
          {state.durationMs.toFixed(1)} ms
        </span>
      </div>

      <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3">
        <Search className="size-4 shrink-0 text-muted-foreground" />

        <input
          aria-label="Filtrar símbolos"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar símbolo…"
          className="min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </label>

      <div className="max-h-64 overflow-y-auto overscroll-contain">
        {visible.slice(0, 200).map((symbol) => {
          const Icon = icons[symbol.kind];

          return (
            <Button
              key={symbol.id}
              type="button"
              variant="ghost"
              className="flex min-h-11 w-full justify-start gap-2 px-2"
              onClick={() => onSelect(symbol.line)}
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" />

              <span className="min-w-0 flex-1 truncate text-left font-mono text-xs">
                {symbol.name}
              </span>

              <span className="text-[10px] text-muted-foreground">
                {symbol.kind}
              </span>

              <span className="text-xs tabular-nums text-muted-foreground">
                L{symbol.line}
              </span>
            </Button>
          );
        })}

        {visible.length === 0 && (
          <p className="p-3 text-xs text-muted-foreground">
            Nenhum símbolo encontrado.
          </p>
        )}

        {visible.length > 200 && (
          <p className="p-2 text-xs text-muted-foreground">
            Refine a busca para exibir outros símbolos.
          </p>
        )}
      </div>
    </section>
  );
}
