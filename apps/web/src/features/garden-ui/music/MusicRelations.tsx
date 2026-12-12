import { EditableText } from "../inline-editing";
import { Frame, format } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicRelations({
  block,
}: {
  block: MusicBlockOf<"music-relations">;
}) {
  return (
    <Frame title={block.title}>
      <div className="space-y-2">
        {block.relations.map((r, i) => (
          <div key={r.id} className="rounded-lg border p-2">
            <strong>
              <EditableText path={`relations.${i}.label`} value={r.label} />
            </strong>
            <p className="text-xs text-muted-foreground">
              {r.kind === "direct" ? "Direta" : "Inferida"} ·{" "}
              <EditableText path={`relations.${i}.reason`} value={r.reason} />
              {r.confidence !== undefined &&
                " · " + format(r.confidence * 100) + "%"}
            </p>
          </div>
        ))}
      </div>
    </Frame>
  );
}
