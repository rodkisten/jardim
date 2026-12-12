import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import type { useScriptoriumAnnotations } from "./ScriptoriumAnnotations";

type Props = {
  items: NonNullable<
    ReturnType<typeof useScriptoriumAnnotations>["query"]["data"]
  >;
  units: { id: number; reference: string; body: string }[];
  onNavigate: (id: number, ordinal?: number) => void;
  onDelete?: (id: string) => void;
  deleting?: boolean;
};

const filters = [
  ["all", "Todas"],
  ["highlight", "Destaques"],
  ["note", "Notas"],
  ["bookmark", "Marcadores"],
] as const;

export function ScriptoriumAnnotationPanel({
  items,
  units,
  onNavigate,
  onDelete,
  deleting,
}: Props) {
  const [filter, setFilter] = useState<string>("all");
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  const visible = items.filter(
    (item) => filter === "all" || item.kind === filter,
  );
  return (
    <section aria-label="Anotações da obra" className="space-y-3">
      <h3 className="text-sm font-medium">Minhas anotações · {items.length}</h3>
      <div className="flex flex-wrap gap-1">
        {filters.map(([value, label]) => (
          <Button
            key={value}
            variant={filter === value ? "default" : "ghost"}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      {!visible.length && (
        <p className="text-sm text-muted-foreground">
          Nenhuma anotação neste filtro.
        </p>
      )}
      <div className="max-h-80 space-y-2 overflow-y-auto">
        {visible.map((item) => {
          const unit = byId.get(item.unit_id);
          const body = unit?.body ?? item.body;
          const quote = body?.slice(
            item.start_offset ?? 0,
            item.end_offset ?? body.length,
          );
          return (
            <article
              key={item.id}
              className="space-y-1 rounded-lg bg-muted p-3"
            >
              <p className="text-xs text-muted-foreground">
                {unit?.reference ??
                  item.reference ??
                  "Trecho ainda não carregado"}
              </p>
              {quote && <p className="line-clamp-3 text-sm">{quote}</p>}
              {item.note && (
                <p className="whitespace-pre-wrap text-sm">{item.note}</p>
              )}
              <div className="flex items-center justify-between gap-2">
                <Button
                  variant="ghost"
                  disabled={!unit && item.ordinal == null}
                  onClick={() => onNavigate(item.unit_id, item.ordinal)}
                >
                  Ir ao trecho
                </Button>
                {onDelete && (
                  <Button
                    variant="ghost"
                    aria-label="Remover anotação"
                    disabled={deleting}
                    onClick={() => onDelete(item.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
