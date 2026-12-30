import { useRef } from "react";
import { Button } from "@rodkisten/girassol/react";
import { ImagePlus, Video, Trash2, Paperclip } from "lucide-react";
import { type ComposerAttachment } from "../../../utils/composer-store";
import { VoiceRecorder } from "./VoiceRecorder";
import { MediaPreview } from "./MediaPreview";
export function ComposerMedia({
  attachments,
  onFiles,
  onRemove,
  onError,
  localScope,
  compact = false,
  onPersistRecording,
}: {
  localScope?: string;
  compact?: boolean;
  onPersistRecording?: (file: File, id: string) => Promise<void>;
  attachments: ComposerAttachment[];
  onFiles: (files: File[]) => void;
  onRemove: (index: number) => void;
  onError: (message: string) => void;
}) {
  const photo = useRef<HTMLInputElement>(null),
    video = useRef<HTMLInputElement>(null),
    audio = useRef<HTMLInputElement>(null);
  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    onFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  };
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={compact ? "min-h-11" : undefined}
          onClick={() => photo.current?.click()}
        >
          <ImagePlus className="size-4" /> Foto
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={compact ? "min-h-11" : undefined}
          onClick={() => video.current?.click()}
        >
          <Video className="size-4" /> Vídeo
        </Button>
        <VoiceRecorder
          compact={compact}
          localScope={localScope}
          onPersistRecording={onPersistRecording}
          onFiles={onFiles}
          onError={onError}
          onFallback={() => audio.current?.click()}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={compact ? "min-h-11" : undefined}
          onClick={() => audio.current?.click()}
        >
          <Paperclip className="size-4" /> Áudio
        </Button>
      </div>
      <input
        hidden
        ref={photo}
        type="file"
        accept="image/*"
        multiple
        onChange={pick}
      />
      <input
        hidden
        ref={video}
        type="file"
        accept="video/*"
        multiple
        onChange={pick}
      />
      <input
        hidden
        ref={audio}
        type="file"
        accept="audio/*"
        multiple
        onChange={pick}
      />
      {attachments.length > 0 && (
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
          {attachments.map((attachment, i) => (
            <article
              key={attachment.id ?? attachment.name + attachment.lastModified}
              className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card p-2 ${attachment.blob.type.startsWith("audio/") ? "col-span-full" : ""}`}
            >
              <MediaPreview attachment={attachment} localOnly={Boolean(localScope)} />
              <div className="mt-2 flex min-w-0 items-center gap-1">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs" title={attachment.name}>
                    {attachment.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {Math.ceil(attachment.blob.size / 1024)} KB
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={"Remover " + attachment.name}
                  onClick={() => onRemove(i)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
