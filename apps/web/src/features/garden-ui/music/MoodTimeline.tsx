import { EditableText } from "../inline-editing";
import { Frame, format } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MoodTimeline({
  block,
}: {
  block: MusicBlockOf<"mood-timeline">;
}) {
  return (
    <Frame title={block.title}>
      <div className="space-y-2">
        {block.points.map((p, i) => (
          <div key={i} className="grid grid-cols-3 gap-2 text-xs">
            <span>
              <EditableText path={`points.${i}.label`} value={p.label} />
            </span>
            <span>
              Energia {p.energy === null ? "—" : format(p.energy * 100) + "%"}
            </span>
            <span>
              Valência{" "}
              {p.valence === null ? "—" : format(p.valence * 100) + "%"}
            </span>
          </div>
        ))}
      </div>
    </Frame>
  );
}
