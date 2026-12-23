import { ChevronDown, Search, X } from "lucide-react";
import { Button } from "../../../components/ui/button";
import type { GitHubFileChangeData } from "./GitHubFileChange";
import { GitHubFilePicker } from "./GitHubFilePicker";

interface GitHubFileBrowserProps {
  count: number;
  visible: GitHubFileChangeData[];
  selected?: string;
  pickerOpen: boolean;
  query: string;
  loading: boolean;
  error: unknown;
  onToggle: () => void;
  onQueryChange: (query: string) => void;
  onSelect: (filename: string) => void;
}

export function GitHubFileBrowser({
  count,
  visible,
  selected,
  pickerOpen,
  query,
  loading,
  error,
  onToggle,
  onQueryChange,
  onSelect,
}: GitHubFileBrowserProps) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-expanded={pickerOpen}
        onClick={onToggle}
        className="min-h-11 w-full justify-between"
      >
        <span className="truncate">
          {pickerOpen ? "Ocultar arquivos" : `Arquivos alterados (${count})`}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={
            pickerOpen
              ? "size-4 rotate-180 transition-transform"
              : "size-4 transition-transform"
          }
        />
      </Button>

      {pickerOpen && (
        <div className="min-w-0 rounded-xl border border-border bg-card p-1.5">
          <div className="flex min-h-11 items-center gap-2 px-2">
            <Search
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />

            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              aria-label="Buscar arquivos alterados"
              placeholder="Buscar arquivo..."
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />

            {query && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Limpar busca"
                onClick={() => onQueryChange("")}
                className="size-11 shrink-0"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>

          <div className="my-1 border-t border-border" />

          <GitHubFilePicker
            files={visible}
            selected={selected}
            onSelect={onSelect}
          />

          {!visible.length && !loading && !error && (
            <p className="px-3 py-5 text-center text-xs text-muted-foreground">
              Nenhum arquivo encontrado.
            </p>
          )}
        </div>
      )}
    </>
  );
}
