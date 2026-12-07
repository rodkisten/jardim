import 'photoswipe/style.css';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import { ImagePlus, Video, Trash2, Paperclip } from 'lucide-react';
import { type ComposerAttachment } from '../../../utils/composer-store';
import { VoiceRecorder } from './VoiceRecorder';
import { VoicePlayer } from '../../../components/VoicePlayer';
function MediaPreview({ attachment }: { attachment: ComposerAttachment }) {
  const [url, setUrl] = useState('');
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFallback(false);
    setFailed(false);
  }, [attachment.blob]);
  const blob = fallback && attachment.original ? attachment.original : attachment.blob;
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  if (failed)
    return (
      <p role="alert" className="rounded bg-muted p-3 text-xs">
        Prévia indisponível. O arquivo foi mantido.
      </p>
    );
  if (!url) return null;
  const type = attachment.blob.type;
  if (type.startsWith('image/'))
    return (
      <img
        src={url}
        alt={attachment.name}
        onError={() => {
          if (!fallback && attachment.original) setFallback(true);
          else setFailed(true);
        }}
        className="h-28 w-full cursor-zoom-in rounded-lg bg-muted object-cover"
        onClick={(event) => {
          const img = event.currentTarget;
          const width = img.naturalWidth || 1200;
          const height = img.naturalHeight || 900;
          void import('photoswipe').then(({ default: PhotoSwipe }) => {
            const viewer = new PhotoSwipe({
              dataSource: [{ src: url, width, height, alt: attachment.name }],
              index: 0,
              bgOpacity: 0.94,
            });
            viewer.init();
          });
        }}
      />
    );
  if (type.startsWith('video/'))
    return (
      <video
        src={url}
        controls
        playsInline
        preload="metadata"
        className="h-28 w-full rounded-lg bg-black object-contain"
      />
    );
  if (type.startsWith('audio/'))
    return <VoicePlayer id={attachment.id ?? attachment.name + attachment.lastModified} url={url} />;
  return null;
}
export function ComposerMedia({
  attachments,
  onFiles,
  onRemove,
  onError,
}: {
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
    event.target.value = '';
  };
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => photo.current?.click()}>
          <ImagePlus className="size-4" /> Foto
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => video.current?.click()}>
          <Video className="size-4" /> Vídeo
        </Button>
        <VoiceRecorder onFiles={onFiles} onError={onError} onFallback={() => audio.current?.click()} />
        <Button type="button" variant="ghost" size="sm" onClick={() => audio.current?.click()}>
          <Paperclip className="size-4" /> Áudio
        </Button>
      </div>
      <input hidden ref={photo} type="file" accept="image/*" multiple onChange={pick} />
      <input hidden ref={video} type="file" accept="video/*" multiple onChange={pick} />
      <input hidden ref={audio} type="file" accept="audio/*" multiple onChange={pick} />
      {attachments.length > 0 && (
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
          {attachments.map((attachment, i) => (
            <article
              key={attachment.id ?? attachment.name + attachment.lastModified}
              className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card p-2 ${attachment.blob.type.startsWith('audio/') ? 'col-span-full' : ''}`}
            >
              <MediaPreview attachment={attachment} />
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
                  aria-label={'Remover ' + attachment.name}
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
