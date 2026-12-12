import { EditableText, EditableNumber } from "../inline-editing";
import { Frame, format } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicStatsGrid({
  block,
}: {
  block: MusicBlockOf<"music-stats-grid">;
}) {
  return (
    <Frame title={block.title}>
      <div className="grid grid-cols-2 gap-2">
        {block.metrics.map((m, i) => (
          <div key={m.id} className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              <EditableText path={`metrics.${i}.label`} value={m.label} />
            </p>
            <strong className="text-xl tabular-nums">
              <EditableNumber path={`metrics.${i}.value`} value={m.value} />{" "}
              {m.unit}
            </strong>
            {m.change !== undefined && (
              <p className="text-xs">
                {m.change > 0 ? "+" : ""}
                {format(m.change)}%
              </p>
            )}
          </div>
        ))}
      </div>
    </Frame>
  );
}
