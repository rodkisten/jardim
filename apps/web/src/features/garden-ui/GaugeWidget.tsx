import type { GardenBlock } from "./schema";

export function GaugeWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "gauge" }>;
}) {
  const percent = (block.value / block.max) * 100;
  return (
    <section className="space-y-2 rounded-xl border border-border p-3">
      <h3 className="text-sm text-muted-foreground">{block.title}</h3>
      <div
        className="relative mx-auto size-32"
        role="meter"
        aria-label={block.title}
        aria-valuemin={0}
        aria-valuemax={block.max}
        aria-valuenow={block.value}
      >
        <svg
          viewBox="0 0 100 100"
          className="size-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-muted"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            pathLength="100"
            strokeDasharray={`${percent} 100`}
            strokeLinecap="round"
            className="text-foreground"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums">
            {block.value}
            {block.unit}
          </span>
          <span className="text-xs text-muted-foreground">de {block.max}</span>
        </div>
      </div>
    </section>
  );
}
