import { ArrowLeft, ArrowRight, Check, History } from "lucide-react";

import { useState } from "react";

import { Button } from "../../../components/ui/button";
import { FileIcon } from "../../../components/ui/file-icon";

import type {
  NavigationHistory,
  NavigationMode,
} from "./github-navigation-history";

interface GitHubHistoryBarProps {
  history: NavigationHistory;
  onJump: (cursor: number) => void;
}

const labels: Record<NavigationMode, string> = {
  diff: "Diff",
  before: "Antes",
  after: "Depois",
};

export function GitHubHistoryBar({ history, onJump }: GitHubHistoryBarProps) {
  const [open, setOpen] = useState(false);

  const { entries, cursor } = history;

  if (entries.length === 0) return null;

  return (
    <div className="min-w-0 rounded-lg border border-border bg-card">
      <div
        role="group"
        aria-label="Histórico de navegação"
        className="flex min-h-11 items-center gap-1 px-1"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0"
          disabled={cursor <= 0}
          aria-label="Voltar no histórico"
          aria-keyshortcuts="Alt+Shift+ArrowLeft"
          title="Voltar · Alt+Shift+←"
          onClick={() => onJump(cursor - 1)}
        >
          <ArrowLeft className="size-4" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11 shrink-0"
          disabled={cursor >= entries.length - 1}
          aria-label="Avançar no histórico"
          aria-keyshortcuts="Alt+Shift+ArrowRight"
          title="Avançar · Alt+Shift+→"
          onClick={() => onJump(cursor + 1)}
        >
          <ArrowRight className="size-4" />
        </Button>

        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          Histórico
          <span className="ml-1.5 font-mono tabular-nums">
            {cursor + 1}/{entries.length}
          </span>
        </span>

        <Button
          type="button"
          variant={open ? "secondary" : "ghost"}
          size="icon"
          className="size-11 shrink-0"
          aria-label="Mostrar arquivos visitados"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <History className="size-4" />
        </Button>
      </div>

      {open && (
        <div className="max-h-[min(40dvh,320px)] space-y-0.5 overflow-y-auto overscroll-contain border-t border-border p-1">
          {entries.map((entry, index) => (
            <Button
              key={`${index}:${entry.filename}:${entry.mode}`}
              type="button"
              variant={index === cursor ? "secondary" : "ghost"}
              aria-current={index === cursor ? "true" : undefined}
              className="h-auto min-h-11 w-full justify-start gap-2 px-2 py-1.5 text-left"
              onClick={() => {
                onJump(index);
                setOpen(false);
              }}
            >
              <FileIcon path={entry.filename} className="size-4 shrink-0" />

              <span className="min-w-0 flex-1">
                <span
                  title={entry.filename}
                  className="block truncate text-xs font-medium"
                >
                  {entry.filename.split("/").pop()}
                </span>

                <span className="block truncate text-[10px] text-muted-foreground">
                  {entry.filename}
                </span>
              </span>

              <span className="shrink-0 text-[10px] text-muted-foreground">
                {labels[entry.mode]}
              </span>

              {index === cursor && <Check className="size-3.5 shrink-0" />}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
