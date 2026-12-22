import { warmPierreDiff } from "./pierre-preload";
import { useState } from "react";
import { ChevronRight, FileCode2 } from "lucide-react";
import { GitHubDiff } from "./GitHubDiff";

export interface GitHubFileChangeData {
  filename: string;
  additions: number;
  deletions: number;
  patch: string | null;
}

interface GitHubFileChangeProps {
  file: GitHubFileChangeData;
}

export function GitHubFileChange({ file }: GitHubFileChangeProps) {
  const [expanded, setExpanded] = useState(false);

  const segments = file.filename.split("/");
  const name = segments.pop();
  const directory = segments.join("/");
  const total = file.additions + file.deletions;

  const addedSegments = total ? Math.round((file.additions / total) * 5) : 0;

  return (
    <details
      className="group min-w-0 overflow-hidden rounded-xl border border-border bg-card"
      onToggle={(event) => {
        setExpanded(event.currentTarget.open);
      }}
    >
      <summary
        onPointerEnter={() => {
          if (file.patch) warmPierreDiff();
        }}
        onFocus={() => {
          if (file.patch) warmPierreDiff();
        }}
        className="flex min-h-14 cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500 [&::-webkit-details-marker]:hidden"
      >
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
        />

        <FileCode2
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />

        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium">{name}</div>

          {directory && (
            <div
              title={file.filename}
              className="truncate font-mono text-[10px] text-muted-foreground"
            >
              {directory}/
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <div className="flex gap-1.5 font-mono text-[10px] tabular-nums">
            <span className="text-green-600 dark:text-green-400">
              +{file.additions}
            </span>

            <span className="text-red-600 dark:text-red-400">
              -{file.deletions}
            </span>
          </div>

          <div aria-hidden="true" className="flex gap-0.5">
            {Array.from({ length: 5 }, (_, index) => (
              <span
                key={index}
                className={
                  !total
                    ? "size-1.5 rounded-[1px] bg-muted"
                    : index < addedSegments
                      ? "size-1.5 rounded-[1px] bg-green-500"
                      : "size-1.5 rounded-[1px] bg-red-500"
                }
              />
            ))}
          </div>
        </div>
      </summary>

      {expanded && (
        <div className="min-w-0 border-t border-border">
          {file.patch ? (
            <GitHubDiff filename={file.filename} patch={file.patch} />
          ) : (
            <p className="p-4 text-xs text-muted-foreground">
              Diff indisponível para este arquivo.
            </p>
          )}
        </div>
      )}
    </details>
  );
}
