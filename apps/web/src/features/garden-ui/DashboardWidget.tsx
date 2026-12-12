import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import type { GardenBlock } from "./schema";

import { EditableText, EditableNumber } from "./inline-editing";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";

type Dashboard = Extract<GardenBlock, { type: "dashboard" }>;

export function DashboardWidget({ block }: { block: Dashboard }) {
  return (
    <section className="not-prose min-w-0 space-y-3 rounded-xl border border-border p-3">
      <h3 className="text-sm font-medium">
        <EditableText path="title" value={block.title} />
      </h3>
      <GardenSortableCollection items={block.metrics} path="metrics">
        <div className="garden-ui-dashboard-grid grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-3">
          {block.metrics.map((metric, index) => (
            <GardenSortableItem
              key={metric.id}
              id={metric.id}
              className="min-w-0 space-y-1 rounded-lg border border-border bg-muted/30 p-3"
              actions={
                <GardenCollectionControls
                  path="metrics"
                  items={block.metrics}
                  index={index}
                  min={1}
                />
              }
            >
              <p className="break-words text-xs text-muted-foreground">
                <EditableText
                  path={`metrics.${index}.title`}
                  value={metric.title}
                />
              </p>
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="min-w-0 text-xl font-semibold tabular-nums [overflow-wrap:anywhere]">
                  <EditableNumber
                    path={`metrics.${index}.value`}
                    value={metric.value}
                  />
                </span>
                <span className="min-w-0 text-xs font-medium text-muted-foreground [overflow-wrap:anywhere]">
                  <EditableText
                    path={`metrics.${index}.unit`}
                    value={metric.unit ?? ""}
                  />
                </span>
              </div>
              {metric.change !== undefined && (
                <p className="text-xs tabular-nums text-muted-foreground">
                  {metric.change > 0 ? "↑ +" : metric.change < 0 ? "↓ " : ""}
                  {metric.change.toLocaleString("pt-BR")}%
                </p>
              )}
            </GardenSortableItem>
          ))}
        </div>
      </GardenSortableCollection>
      <GardenCollectionAdd
        path="metrics"
        items={block.metrics}
        max={12}
        label="Adicionar métrica"
        create={() => ({
          id: crypto.randomUUID(),
          title: "Nova métrica",
          value: 0,
        })}
      />
    </section>
  );
}
