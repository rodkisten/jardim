import type { GardenBlock } from "./schema";

export function SparklineWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "sparkline" }>;
}) {
  const scale = Math.max(1, ...block.data.map(Math.abs));
  const values = block.data.map((value) => value / scale);
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  const points = values
    .map((value, index) => {
      const x = 4 + (index / (values.length - 1)) * 232;
      const y = range === 0 ? 32 : 60 - ((value - min) / range) * 56;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <section className="space-y-2 rounded-xl border border-border p-3">
      <h3 className="text-sm text-muted-foreground">{block.title}</h3>
      <p className="text-2xl font-semibold tabular-nums">
        {block.data.at(-1)}
        {block.unit}
      </p>
      <svg
        viewBox="0 0 240 64"
        className="h-16 w-full text-foreground"
        role="img"
        aria-label={block.title + ": " + block.data.join(", ")}
      >
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
    </section>
  );
}
