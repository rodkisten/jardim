import { Button } from "@rodkisten/girassol/react";
import { Highlighter, NotebookPen, X } from "lucide-react";

export const annotationTones: Record<string, string> = {
  yellow: "bg-amber-400/15",
  green: "bg-emerald-400/15",
  blue: "bg-blue-400/15",
  pink: "bg-pink-400/15",
  purple: "bg-violet-400/15",
};

const labels: Record<string, string> = {
  yellow: "Amarelo",
  green: "Verde",
  blue: "Azul",
  pink: "Rosa",
  purple: "Roxo",
};

type Props = {
  quote: string;
  color: string;
  disabled: boolean;
  onColor: (color: string) => void;
  onHighlight: () => void;
  onNote: () => void;
  onCancel: () => void;
};

export function AnnotationSelectionMenu(props: Props) {
  return (
    <section
      aria-label="Anotar seleção"
      className="sticky bottom-4 z-20 space-y-2 rounded-xl border border-border bg-background/95 p-3 shadow-lg backdrop-blur"
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {props.quote}
        </p>
        <Button
          variant="ghost"
          aria-label="Cancelar seleção"
          onClick={props.onCancel}
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(annotationTones).map(([tone, style]) => (
          <button
            key={tone}
            type="button"
            aria-label={labels[tone]}
            aria-pressed={props.color === tone}
            onClick={() => props.onColor(tone)}
            className={
              "size-7 rounded-full border border-current/20 ring-foreground aria-pressed:ring-2 " +
              style
            }
          />
        ))}
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            disabled={props.disabled}
            aria-label="Destacar seleção"
            onClick={props.onHighlight}
          >
            <Highlighter className="size-4" />
          </Button>
          <Button
            variant="ghost"
            disabled={props.disabled}
            aria-label="Anotar seleção"
            onClick={props.onNote}
          >
            <NotebookPen className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
