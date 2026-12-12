import { useId, useState } from "react";
import type { GardenBlock } from "./schema";

export function SliderWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "slider" }>;
}) {
  const id = useId();
  const [value, setValue] = useState(block.initial);
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {block.title}
        </label>
        <output htmlFor={id} className="font-semibold tabular-nums">
          {value}
          {block.unit}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={block.min}
        max={block.max}
        step={block.step}
        value={value}
        onChange={(event) => setValue(event.currentTarget.valueAsNumber)}
        className="w-full accent-foreground"
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          {block.min}
          {block.unit}
        </span>
        <button
          type="button"
          onClick={() => setValue(block.initial)}
          className="underline underline-offset-2"
        >
          Reset
        </button>
        <span>
          {block.max}
          {block.unit}
        </span>
      </div>
    </section>
  );
}
