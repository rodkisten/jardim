import { Maximize2, Minimize2 } from "lucide-react";
import { Button } from "../../../components/ui/button";

interface GitHubViewerHeaderProps {
  count: number;
  total?: number;
  expanded: boolean;
  onToggle: () => void;
}

export function GitHubViewerHeader({
  count,
  total,
  expanded,
  onToggle,
}: GitHubViewerHeaderProps) {
  return (
    <div className="flex items-center justify-between px-1">
      <h3 className="text-xs font-medium text-muted-foreground">
        Arquivos alterados
      </h3>

      <div className="flex items-center gap-2">
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {count}
          {typeof total === "number" && total > count ? ` / ${total}` : ""}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={
            expanded ? "Restaurar visualizador" : "Expandir visualizador"
          }
          aria-pressed={expanded}
          title={expanded ? "Restaurar" : "Tela cheia"}
          onClick={onToggle}
          className="size-11 shrink-0"
        >
          {expanded ? (
            <Minimize2 className="size-4" />
          ) : (
            <Maximize2 className="size-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
