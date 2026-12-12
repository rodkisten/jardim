import { ComposerMedia } from "@/features/media/components/ComposerMedia";
import { EditorPerformancePanel } from "@/components/EditorPerformancePanel";
import { CompressionPanel } from "@/components/CompressionPanel";
import {
  MediaContext,
  MediaReplaceContext,
} from "@/features/media/components/MediaNode";
import { PublicationNotes } from "@/components/PublicationNotes";
import { SurfacePanels } from "@/components/SurfacePanels";
import { TagInput } from "@/components/TagInput";
import { Input } from "@rodkisten/girassol/react";
import type { CompressionResult } from "@/utils/image-compression";
import type { ImageOptions } from "@/utils/image-options";
import type { Note } from "@/utils/notes";
import type { ComposerSnapshot } from "@/utils/composer-store";

type DiaryComposerPanelsProps = {
  snapshot: ComposerSnapshot;
  busy: boolean;
  options: ImageOptions;
  results: CompressionResult[];
  progress: string;
  processing: boolean;
  onTitleChange: (title: string) => void;
  onNotesChange: (notes: Note[]) => void;
  onFiles: (files: File[], targetNoteId?: string) => void | Promise<void>;
  onReplaceMedia: (id: string, file: File) => Promise<void>;
  onTagsChange: (tags: string) => void;
  onOptionsChange: (options: ImageOptions) => void;
  onClearResults: () => void;
  onRecompress: (id: string) => void | Promise<void>;
  onRemoveAttachment: (index: number) => void;
  onError: (message: string) => void;
};

export function DiaryComposerPanels({
  snapshot,
  busy,
  options,
  results,
  progress,
  processing,
  onTitleChange,
  onNotesChange,
  onFiles,
  onReplaceMedia,
  onTagsChange,
  onOptionsChange,
  onClearResults,
  onRecompress,
  onRemoveAttachment,
  onError,
}: DiaryComposerPanelsProps) {
  const { draft, attachments } = snapshot;

  return (
    <>
      {import.meta.env.DEV && <EditorPerformancePanel />}
      <fieldset disabled={busy} className="min-w-0 max-w-full space-y-4">
        <SurfacePanels
          surface="diary"
          labels={{
            title: "Título",
            notes: "Editor de notas",
            tags: "Tags",
            previews: "Links",
            compression: "Compressão",
            attachments: "Anexos",
          }}
          panels={{
            title: (
              <label className="block space-y-1 text-sm">
                Título (opcional)
                <Input
                  className="text-base"
                  placeholder="Automático pelo primeiro H1"
                  maxLength={160}
                  value={draft.title}
                  onChange={(event) => onTitleChange(event.target.value)}
                />
              </label>
            ),
            notes: (
              <MediaReplaceContext.Provider value={onReplaceMedia}>
                <MediaContext.Provider value={attachments}>
                  <PublicationNotes
                    notes={snapshot.notes ?? []}
                    onChange={onNotesChange}
                    onFiles={onFiles}
                  />
                </MediaContext.Provider>
              </MediaReplaceContext.Provider>
            ),
            tags: <TagInput value={draft.tags} onChange={onTagsChange} />,
            previews: null,
            compression: (
              <div>
                <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                  Cole ou arraste arquivos para adicionar à publicação.
                </p>
                {(processing ||
                  attachments.some((a) =>
                    a.blob.type.startsWith("image/"),
                  )) && (
                  <CompressionPanel
                    options={options}
                    onChange={onOptionsChange}
                    results={results}
                    progress={progress}
                    onClear={onClearResults}
                    attachments={attachments}
                    processing={processing}
                    onRecompress={onRecompress}
                  />
                )}
              </div>
            ),
            attachments: (
              <ComposerMedia
                attachments={attachments}
                onError={onError}
                onFiles={onFiles}
                onRemove={onRemoveAttachment}
              />
            ),
          }}
        />
      </fieldset>
    </>
  );
}
