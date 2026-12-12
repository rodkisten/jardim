import {
  EditableText,
  EditableNumber,
  EditableProgress,
} from "../inline-editing";
import { Frame, format } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicDNA({ block }: { block: MusicBlockOf<"music-dna"> }) {
  return (
    <Frame title={block.title}>
      <div className="space-y-3">
        <p>
          {block.bpm == null ? (
            "—"
          ) : (
            <EditableNumber path="bpm" value={block.bpm} />
          )}{" "}
          BPM ·{" "}
          <EditableText
            path="key"
            value={block.key ?? "Tonalidade desconhecida"}
          />
        </p>
        {block.features.map((f, i) => (
          <div key={f.id}>
            <div className="flex justify-between text-xs">
              <span>
                <EditableText path={`features.${i}.label`} value={f.label} />
              </span>
              <span>
                {f.value === null ? "Sem dados" : format(f.value * 100) + "%"}
              </span>
            </div>
            {f.value === null ? null : f.provider ? (
              <progress
                className="w-full accent-primary"
                max={1}
                value={f.value}
                aria-label={f.label}
              />
            ) : (
              <EditableProgress
                path={`features.${i}.value`}
                value={f.value}
                label={f.label}
              />
            )}
            {f.provider && (
              <p className="text-xs text-muted-foreground">{f.provider}</p>
            )}
          </div>
        ))}
      </div>
    </Frame>
  );
}
