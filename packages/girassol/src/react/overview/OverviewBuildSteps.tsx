export function OverviewBuildSteps({
  events,
}: {
  events: Record<string, unknown>[];
}) {
  return (
    <ol className="max-h-96 overflow-auto divide-y divide-border">
      {events.map((event, i) => {
        const level = String(event.level ?? "info");
        const { color, symbol } = levelPresentation(level);
        return (
          <li key={i} className="flex items-start gap-2 py-2 text-xs">
            <span className={color}>{symbol}</span>
            <div className="min-w-0 flex-1">
              <div className="break-words text-foreground">
                {String(event.label ?? event.kind ?? "Etapa")}
              </div>
              {typeof event.namespace === "string" && (
                <div className="text-muted-foreground">{event.namespace}</div>
              )}
            </div>
            {typeof event.durationMs === "number" && (
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {event.durationMs} ms
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const presentations = new Map([
  ["error", { color: "text-red-500", symbol: "×" }],
  ["success", { color: "text-emerald-500", symbol: "✓" }],
  ["warning", { color: "text-amber-500", symbol: "!" }],
]);

function levelPresentation(level: string) {
  return (
    presentations.get(level) ?? {
      color: "text-muted-foreground",
      symbol: "·",
    }
  );
}
