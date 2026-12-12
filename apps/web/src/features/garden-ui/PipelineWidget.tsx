import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import { EditableText } from "./inline-editing";
import type { GardenBlock } from "./schema";

const statuses = {
  pending: { label: "Pendente", color: "bg-muted-foreground" },
  running: {
    label: "Executando",
    color: "bg-blue-500 motion-safe:animate-pulse",
  },
  success: { label: "Concluído", color: "bg-emerald-500" },
  error: { label: "Falhou", color: "bg-red-500" },
};

export function PipelineWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "pipeline" }>;
}) {
  const completed = block.steps.filter(
    (step) => step.status === "success",
  ).length;
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <header className="flex justify-between gap-2">
        <h3 className="text-sm font-medium">{block.title}</h3>
        <span className="text-xs text-muted-foreground">
          {completed}/{block.steps.length}
        </span>
      </header>
      <progress
        className="h-2 w-full accent-foreground"
        aria-label="Etapas concluídas"
        value={completed}
        max={block.steps.length}
      />
      <GardenSortableCollection items={block.steps} path="steps">
        <ol className="space-y-3">
          {block.steps.map((step, index) => (
            <GardenSortableItem
              as="li"
              id={step.id}
              key={step.id}
              className="flex items-start gap-3"
            >
              <span
                aria-hidden="true"
                className={
                  "mt-1.5 size-2 shrink-0 rounded-full " +
                  statuses[step.status].color
                }
              />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">
                  <EditableText
                    path={`steps.${index}.label`}
                    value={step.label}
                  />
                </p>
                <p className="text-xs text-muted-foreground">
                  {statuses[step.status].label}
                </p>
              </div>
              <GardenCollectionControls
                path="steps"
                items={block.steps}
                index={index}
                min={1}
              />
              {step.durationMs !== undefined && (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {(step.durationMs / 1000).toLocaleString("pt-BR")} s
                </span>
              )}
            </GardenSortableItem>
          ))}
        </ol>
      </GardenSortableCollection>
      <GardenCollectionAdd
        path="steps"
        items={block.steps}
        label="Adicionar etapa"
        create={() => ({
          id: crypto.randomUUID(),
          label: "Nova etapa",
          status: "pending" as const,
        })}
      />
    </section>
  );
}
