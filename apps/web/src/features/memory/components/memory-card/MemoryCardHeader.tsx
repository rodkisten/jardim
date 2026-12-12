import { DisplayDate } from "../../../../components/DisplayDate";
import type { Memory } from "@rodkisten/jardim-contracts";
import type { TimelineSearch } from "../../../../utils/timeline-context";
import { memorySource, sources } from "../../../../utils/timeline";
import { timelineKind } from "../../../../utils/timeline-presentation";
import { memoryTransitionEnabled } from "../../../../utils/memory-transition";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Music2,
  Video,
  CloudSun,
  Image,
  MoreHorizontal,
  FileChartColumn,
  Search,
} from "lucide-react";
const icons = {
  diary: BookOpen,
  youtube: Video,
  google: Search,
  spotify: Music2,
  culture: Image,
  weather: CloudSun,
};
export function MemoryCardHeader({
  memory,
  context,
  canPreview,
  showPreview,
  togglePreview,
}: {
  memory: Memory;
  context?: TimelineSearch;
  canPreview: boolean;
  showPreview: boolean;
  togglePreview: () => void;
}) {
  const source = memorySource(memory);
  const kind = timelineKind(memory);
  const report =
    memory.tags.includes("project-radar") || memory.tags.includes("relatório");
  const Icon = report ? FileChartColumn : icons[source];
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10">
        <Icon className="size-4 text-primary" />
      </span>
      <span className="min-w-0 truncate font-medium">
        {report
          ? "Relatório"
          : kind === "music"
            ? "Música"
            : kind === "video"
              ? "Vídeo"
              : kind === "media"
                ? "Multimídia"
                : kind === "reflection"
                  ? "Reflexão"
                  : sources[source]}
      </span>
      <time
        className="ml-auto"
        dateTime={new Date(memory.createdAt).toISOString()}
      >
        {<DisplayDate value={memory.createdAt} />}
      </time>
      <details className="relative">
        <summary
          aria-label="Ações da memória"
          className="cursor-pointer list-none rounded-md p-2 hover:bg-muted"
        >
          <MoreHorizontal className="size-4" />
        </summary>
        <div className="absolute right-0 z-20 mt-1 w-40 space-y-1 rounded-xl border border-border bg-card p-2 shadow-lg">
          <Link
            viewTransition={memoryTransitionEnabled()}
            to="/memories/$id"
            params={{ id: memory.id }}
            search={{ context }}
            className="block rounded-md p-2 hover:bg-muted"
          >
            Abrir memória
          </Link>
          {canPreview && (
            <button
              type="button"
              className="w-full rounded-md p-2 text-left hover:bg-muted"
              onClick={togglePreview}
            >
              {showPreview ? "Ocultar preview" : "Mostrar preview"}
            </button>
          )}
        </div>
      </details>
    </div>
  );
}
