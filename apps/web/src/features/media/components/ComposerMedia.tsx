import 'photoswipe/style.css';
import { AudioPlayer } from '../audio/AudioPlayer';
import { AudioTranscript } from '../audio/AudioTranscript';
import { voiceConstraints, voiceRecorderOptions } from '../audio/capture';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import { ImagePlus, Video, Mic, Square, Trash2, Paperclip } from 'lucide-react';
import { type ComposerAttachment } from '../../../utils/composer-store';
import { setUpdateBlocker } from '../../../utils/update-guard';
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
    return <AudioPlayer src={url} />;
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
  const recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    mounted = useRef(true),
    timer = useRef<ReturnType<typeof setInterval> | null>(null),
    starting = useRef(false);
  const [recording, setRecording] = useState(false),
    [seconds, setSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const callback = useRef(onFiles);
  callback.current = onFiles;
  const error = useRef(onError);
  error.current = onError;
  function cleanup() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
    setUpdateBlocker('voice-recording', false);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
      cleanup();
    };
  }, []);
  async function record() {
    if (starting.current || recorder.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      audio.current?.click();
      return;
    }
    starting.current = true;
    setUpdateBlocker('voice-recording', true);
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: voiceConstraints });
      if (!mounted.current) {
        input.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = input;
      const instance = new MediaRecorder(input, voiceRecorderOptions((type) =>
        MediaRecorder.isTypeSupported(type),
      ));
      recorder.current = instance;
      const chunks: Blob[] = [];
      let bytes = 0;
      let failed = false;
      instance.ondataavailable = (e) => {
        if (e.data.size) {
          chunks.push(e.data);
          bytes += e.data.size;
          if (bytes > 11 * 1024 * 1024 && instance.state === 'recording') instance.stop();
        }
      };
      instance.onerror = () => {
        failed = true;
        error.current('Não foi possível gravar áudio.');
        if (instance.state === 'recording') instance.stop();
      };
      instance.onstop = () => {
        const type = (instance.mimeType || chunks[0]?.type || 'audio/mp4').split(';')[0];
        const blob = new Blob(chunks, { type });
        cleanup();
        if (mounted.current) {
          setRecording(false);
          setPaused(false);
          if (!failed && blob.size)
            callback.current([
              new File([blob], 'voz-' + Date.now() + (type === 'audio/mp4' ? '.m4a' : '.webm'), {
                type,
              }),
            ]);
        }
      };
      instance.start(500);
      setSeconds(0);
      setRecording(true);
      timer.current = setInterval(() => setSeconds((s) => s + (instance.state === 'recording' ? 1 : 0)), 1000);
    } catch (e) {
      cleanup();
      if (mounted.current)
        error.current(e instanceof Error ? e.message : 'Microfone indisponível.');
    } finally {
      starting.current = false;
    }
  }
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
        <Button
          type="button"
          variant={recording ? 'default' : 'outline'}
          size="sm"
          onClick={() => (recording ? recorder.current?.stop() : void record())}
        >
          {recording ? <Square className="size-4" /> : <Mic className="size-4" />}
          {recording
            ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
            : 'Gravar áudio'}
        </Button>
        {recording && (
          <Button type="button" variant="outline" size="sm" onClick={() => {
            const instance = recorder.current;
            if (instance?.state === 'recording') {
              instance.pause();
              setPaused(true);
            } else if (instance?.state === 'paused') {
              instance.resume();
              setPaused(false);
            }
          }}>{paused ? 'Continuar' : 'Pausar'}</Button>
        )}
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
              className="min-w-0 overflow-hidden rounded-xl border border-border bg-card p-2"
            >
              <MediaPreview attachment={attachment} />
              {attachment.blob.type.startsWith('audio/') && <AudioTranscript blob={attachment.blob} />}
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
