import { useGardenInline } from "../inline-editing";
import { Frame } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function ListeningHeatmap({
  block,
}: {
  block: MusicBlockOf<"listening-heatmap">;
}) {
  const editor = useGardenInline();
  return (
    <Frame title={block.title}>
      <div className="grid grid-cols-7 gap-1">
        {block.days.map((d, i) => (
          <button
            type="button"
            disabled={!editor}
            onClick={() => {
              const raw = window.prompt(d.date, String(d.plays));
              if (
                raw !== null &&
                raw.trim() &&
                Number.isSafeInteger(Number(raw)) &&
                Number(raw) >= 0
              )
                editor?.update(`days.${i}.plays`, Number(raw));
            }}
            key={d.date}
            className="aspect-square rounded-sm bg-primary"
            style={{
              opacity:
                d.plays === 0
                  ? 0.08
                  : Math.min(
                      1,
                      0.2 +
                        d.plays /
                          Math.max(1, ...block.days.map((x) => x.plays)),
                    ),
            }}
            title={d.date + ": " + d.plays}
            aria-label={d.date + ": " + d.plays}
          />
        ))}
      </div>
    </Frame>
  );
}
