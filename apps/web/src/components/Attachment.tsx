import { VideoPlayer } from './VideoPlayer';
import { VoicePlayer } from './VoicePlayer';
import { ImageViewer } from './ImageViewer';
import { useEffect, useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import {
  readImageDimensions,
  rememberImageDimensions,
  type ImageDimensions,
} from '../utils/image-dimensions';
import { db } from '../utils/db';
type Media = {
  url: string;
  type: string;
  name: string;
  originalUrl?: string;
  originalName?: string;
};
export function Attachment({ id }: { id: string }) {
  const [media, setMedia] = useState<Media | null>(null),
    [error, setError] = useState(''),
    [attempt, retry] = useState(0);
  const [dimensions, setDimensions] = useState<ImageDimensions>();
  const cached = dimensions?.id === id ? dimensions : undefined;
  useEffect(() => {
    let disposed = false,
      objectUrl = '',
      originalUrl = '';
    const controller = new AbortController();
    setMedia(null);
    setError('');
    async function load() {
      try {
        const [local, size] = await Promise.all([db.attachments.get(id), readImageDimensions(id)]);
        if (disposed) return;
        setDimensions(size);
        if (local) {
          objectUrl = URL.createObjectURL(local.blob);
          if (local.original) originalUrl = URL.createObjectURL(local.original);
          setMedia({
            url: objectUrl,
            type: local.blob.type,
            name: local.name,
            originalUrl: originalUrl || undefined,
            originalName: local.originalName,
          });
          return;
        }
        const url = '/v2/media/' + encodeURIComponent(id);
        const response = await fetch(url, { method: 'HEAD', signal: controller.signal });
        if (!response.ok) throw new Error('Anexo ainda não recebido.');
        if (!disposed)
          setMedia({ url, type: response.headers.get('Content-Type') || '', name: 'anexo' });
      } catch (error) {
        if (!disposed)
          setError(error instanceof Error ? error.message : 'Não foi possível abrir o anexo.');
      }
    }
    void load();
    return () => {
      disposed = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (originalUrl) URL.revokeObjectURL(originalUrl);
    };
  }, [id, attempt]);
  if (!media)
    return (
      <div
        className="min-h-16 rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground"
        style={
          !error && cached
            ? { aspectRatio: `${cached.width} / ${cached.height}`, maxHeight: '20rem' }
            : undefined
        }
        role="status"
      >
        {error || 'Abrindo anexo…'}{' '}
        {error && (
          <Button variant="ghost" size="sm" onClick={() => retry((n) => n + 1)}>
            Tentar novamente
          </Button>
        )}
      </div>
    );
  return (
    <figure className="space-y-1 overflow-hidden rounded-lg">
      {media.type.startsWith('image/') ? (
        <ImageViewer
          key={media.url}
          url={media.url}
          name={media.name}
          dimensions={cached}
          onDimensions={(width, height) => {
            if (cached?.width === width && cached.height === height) return;
            setDimensions({ id, width, height });
            void rememberImageDimensions(id, width, height);
          }}
        />
      ) : media.type.startsWith('video/') ? (
        <VideoPlayer id={id} url={media.url} />
      ) : media.type.startsWith('audio/') ? (
        <VoicePlayer id={id} url={media.url} />
      ) : null}
      <figcaption>
        <a
          className="text-xs text-primary"
          href={media.originalUrl ?? media.url}
          download={media.originalName ?? media.name}
        >
          {media.originalUrl ? 'Baixar original' : 'Baixar arquivo'}
        </a>
      </figcaption>
    </figure>
  );
}
