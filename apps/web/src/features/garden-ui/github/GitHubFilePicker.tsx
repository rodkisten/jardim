import { FileIcon } from "../../../components/ui/file-icon";
import type { GitHubFileChangeData } from "./GitHubFileChange";
import { warmPierreDiff } from "./pierre-preload";

interface FilePickerProps {
  files: GitHubFileChangeData[];
  selected: string | undefined;
  onSelect: (filename: string) => void;
}

export function GitHubFilePicker({
  files,
  selected,
  onSelect,
}: FilePickerProps) {
  return (
    <div
      className="max-h-60 space-y-1 overflow-y-auto overscroll-contain"
      aria-label="Arquivos alterados"
    >
      {files.map((file) => {
        const active = selected === file.filename;
        const segments = file.filename.split("/");
        const name = segments.pop();
        const directory = segments.join("/");

        return (
          <button
            key={file.filename}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(file.filename)}
            onPointerEnter={() => {
              warmPierreDiff();
            }}
            className="flex min-h-12 w-full min-w-0 items-center gap-2 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-muted/60 aria-pressed:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-400"
          >
            <FileIcon path={file.filename} className="size-5 shrink-0" />

            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">
                {name}
              </span>

              {directory && (
                <span className="block truncate font-mono text-[10px] text-muted-foreground">
                  {directory}/
                </span>
              )}
            </span>

            <span className="shrink-0 font-mono text-[11px] tabular-nums text-green-700 [[data-theme=dark]_&]:text-[#7cc995]">
              +{file.additions}
            </span>

            <span className="shrink-0 font-mono text-[11px] tabular-nums text-red-700 [[data-theme=dark]_&]:text-[#f28b82]">
              -{file.deletions}
            </span>
          </button>
        );
      })}
    </div>
  );
}
