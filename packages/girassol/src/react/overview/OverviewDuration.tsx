import type { OverviewComponent } from "./types";
export function OverviewDuration({
  component,
}: {
  component: Extract<OverviewComponent, { type: "duration-chart" }>;
}) {
  const max = Math.max(0, ...component.items.map((item) => item.duration_ms));
  return (
    <div className="space-y-2">
      {component.items.map((item, i) => (
        <div key={i} className="space-y-1">
          <div className="flex justify-between gap-2 text-xs">
            <span className="min-w-0 break-words">{item.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {item.duration_ms.toFixed(2)} ms
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-blue-500"
              style={{
                width: (max ? (item.duration_ms / max) * 100 : 0) + "%",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
