import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { FileIcon } from "../../../components/ui/file-icon";

export type GitHubViewerMode = "diff" | "before" | "after";

interface GitHubViewerToolbarProps {
  filename: string;
  index: number;
  count: number;
  mode: GitHubViewerMode;
  onPrevious: () => void;
  onNext: () => void;
  onClose: () => void;
  onModeChange: (mode: GitHubViewerMode) => void;
}

export function GitHubViewerToolbar({
  filename,
  index,
  count,
  mode,
  onPrevious,
  onNext,
  onClose,
  onModeChange,
}: GitHubViewerToolbarProps) {
  return (
    <div className="sticky top-0 z-20 rounded-t-xl bg-card shadow-sm">
      <div className="flex min-h-12 items-center gap-1 border-b border-border px-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={index <= 0}
          onClick={onPrevious}
          aria-label="Arquivo anterior"
          className="size-11 shrink-0"
        >
          <ChevronLeft className="size-4" />
        </Button>

        <div className="min-w-0 flex-1 text-center">
          <div className="flex min-w-0 items-center justify-center gap-1.5">
            <FileIcon path={filename} className="size-4 shrink-0" />
            <p title={filename} className="truncate text-xs font-medium">
              {filename.split("/").pop()}
            </p>
          </div>

          <p className="text-[10px] tabular-nums text-muted-foreground">
            {index + 1} de {count}
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={index >= count - 1}
          onClick={onNext}
          aria-label="Próximo arquivo"
          className="size-11 shrink-0"
        >
          <ChevronRight className="size-4" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Fechar diff"
          className="size-11 shrink-0"
        >
          <X className="size-4" />
        </Button>
      </div>

      <div
        role="group"
        aria-label="Modo de visualização"
        className="grid grid-cols-3 gap-1 border-b border-border p-1.5"
      >
        {(
          [
            ["diff", "Diff"],
            ["before", "Antes"],
            ["after", "Depois"],
          ] as const
        ).map(([value, label]) => (
          <Button
            key={value}
            type="button"
            variant={mode === value ? "secondary" : "ghost"}
            aria-pressed={mode === value}
            onClick={() => onModeChange(value)}
            className="min-h-11"
          >
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
