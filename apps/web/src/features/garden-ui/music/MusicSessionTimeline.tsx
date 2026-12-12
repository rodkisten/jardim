import { EditableText, EditableNumber } from "../inline-editing";
import { Frame, format } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicSessionTimeline({
  block,
}: {
  block: MusicBlockOf<"music-session-timeline">;
}) {
  return (
    <Frame title={block.title}>
      <ol className="space-y-3 border-l pl-3">
        {block.sessions.map((s, i) => (
          <li key={s.id}>
            <time
              className="text-xs text-muted-foreground"
              dateTime={s.startedAt}
            >
              {s.startedAt}
            </time>
            <p>
              <EditableText path={`sessions.${i}.label`} value={s.label} />
            </p>
            <p className="text-xs">
              <EditableNumber path={`sessions.${i}.plays`} value={s.plays} />{" "}
              reproduções
              {s.durationMs !== undefined &&
                " · " + format(s.durationMs / 60000) + " min"}
            </p>
          </li>
        ))}
      </ol>
    </Frame>
  );
}
