import type { GardenBlock } from "./schema";

const tallWidgets = new Set<GardenBlock["type"]>([
  "chart",
  "diagram",
  "flowchart",
  "calendar",
  "gallery",
  "dashboard",
  "overview",
  "project-board",
]);

export function WidgetSkeleton({ type }: { type: GardenBlock["type"] }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="rounded-xl border border-border p-4"
    >
      <span className="sr-only">Carregando componente</span>
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        <div className="h-4 w-1/3 rounded bg-muted" />
        <div
          className={
            tallWidgets.has(type)
              ? "h-40 rounded bg-muted"
              : "h-16 rounded bg-muted"
          }
        />
      </div>
    </div>
  );
}
