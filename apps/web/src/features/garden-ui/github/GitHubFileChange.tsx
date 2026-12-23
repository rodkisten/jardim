import { warmPierreDiff } from "./pierre-preload";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { FileIcon } from "../../../components/ui/file-icon";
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
      className="group min-w-0 overflow-hidden rounded-lg border border-black/[0.08] bg-[#f6f6f6] [[data-theme=dark]_&]:border-white/[0.08] [[data-theme=dark]_&]:bg-[#252525]"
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
        className="flex min-h-14 cursor-pointer list-none items-center gap-2.5 px-3 py-2 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-400 [&::-webkit-details-marker]:hidden"
      >
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
        />

        <FileIcon path={file.filename} className="size-5 shrink-0" />

        <div className="min-w-0 flex-1">
          <div className="truncate font-sans text-[13px] font-medium">
            {name}
          </div>

          {directory && (
            <div
              title={file.filename}
              className="truncate font-mono text-[11px] text-muted-foreground"
            >
              {directory}/
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <div className="flex gap-1.5 font-mono text-[10px] tabular-nums">
            <span className="text-green-700 [[data-theme=dark]_&]:text-[#7cc995]">
              +{file.additions}
            </span>

            <span className="text-red-700 [[data-theme=dark]_&]:text-[#f28b82]">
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
        <div className="min-w-0">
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
