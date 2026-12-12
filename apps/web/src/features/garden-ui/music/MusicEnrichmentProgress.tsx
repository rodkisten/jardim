import { Frame, format } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicEnrichmentProgress({
  block,
}: {
  block: MusicBlockOf<"music-enrichment-progress">;
}) {
  return (
    <Frame title={block.title}>
      <div className="space-y-2">
        <progress
          className="w-full accent-primary"
          max={Math.max(1, block.total)}
          value={block.completed}
          aria-label="Faixas concluídas"
        />
        <p>
          {format(block.completed)} / {format(block.total)} concluídas
        </p>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <span>Pendentes: {block.pending}</span>
          <span>Parciais: {block.partial}</span>
          <span>Falhas: {block.failed}</span>
        </div>
      </div>
    </Frame>
  );
}
