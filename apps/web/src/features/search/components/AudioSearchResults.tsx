import { Link } from "@tanstack/react-router";
import { AudioLines } from "lucide-react";
import { SearchHighlight } from "../../../components/SearchHighlight";
import type { MemoryAudioHit } from "../../../utils/use-cloud-ocr-search";
import { mediaTime } from "../../../utils/waveform";

export function AudioSearchResults({
  hits,
  memories,
  query,
}: {
  hits: MemoryAudioHit[];
  memories: { id: string; title?: string }[];
  query: string;
}) {
  if (!query.trim()) return null;
  const titles = new Map(memories.map((memory) => [memory.id, memory.title]));
  const visible = hits.filter((hit) => titles.has(hit.memoryId)).slice(0, 50);
  if (!visible.length) return null;
  return (
    <section className="space-y-2" aria-label="Resultados em áudios">
      <h2 className="flex items-center gap-2 text-sm font-medium">
        <AudioLines className="size-4" /> Transcrições de áudio
      </h2>
      {visible.map((hit) => (
        <Link
          key={hit.memoryId + ":" + hit.mediaId + ":" + hit.segmentId}
          to="/memories/$id"
          params={{ id: hit.memoryId }}
          search={{ audioId: hit.mediaId, audioStartMs: hit.startMs }}
          className="block space-y-2 rounded-xl border border-border p-3 hover:bg-muted/30"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-sm font-medium text-primary">
              {titles.get(hit.memoryId) || "Memória"}
            </span>
            <span className="shrink-0 font-mono text-xs text-primary">
              {mediaTime(hit.startMs / 1000)}
            </span>
          </div>
          <p className="break-words text-sm text-muted-foreground">
            <SearchHighlight text={hit.snippet} query={query} />
          </p>
        </Link>
      ))}
    </section>
  );
}
