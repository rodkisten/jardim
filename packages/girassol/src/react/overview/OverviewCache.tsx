import type { OverviewComponent } from "./types";
export function OverviewCache({
  component: c,
}: {
  component: Extract<OverviewComponent, { type: "cache-stats" }>;
}) {
  const rows = c.metrics
    ? ["path", "provider"]
        .filter((key) => c.metrics?.[key + "_misses"] !== undefined)
        .map((key) => ({
          label: key === "path" ? "PATH inventory" : "Native providers",
          hits:
            (c.metrics?.[key + "_memory_hits"] ?? 0) +
            (c.metrics?.[key + "_disk_hits"] ?? 0),
          misses: c.metrics?.[key + "_misses"] ?? 0,
        }))
    : c.hits !== undefined && c.completed_uncached !== undefined
      ? [{ label: "BuildKit", hits: c.hits, misses: c.completed_uncached }]
      : [];
  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const total = row.hits + row.misses;
        const rate = total ? (row.hits / total) * 100 : 0;
        return (
          <div key={row.label} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span>{row.label}</span>
              <span className="tabular-nums">
                {total ? rate.toFixed(1) + "%" : "—"}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: rate + "%" }}
              />
            </div>
            <div className="text-xs text-muted-foreground">
              {row.hits} hits · {row.misses} misses
            </div>
          </div>
        );
      })}
      {!rows.length && (
        <p className="text-xs text-muted-foreground">
          Sem métricas de cache reconhecidas.
        </p>
      )}
    </div>
  );
}
