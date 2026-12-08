import { VideoPlayer } from './VideoPlayer';
import { VoicePlayer } from './VoicePlayer';
import { ImageViewer } from './ImageViewer';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import {
  readImageDimensions,
  rememberImageDimensions,
  type ImageDimensions,
} from '../utils/image-dimensions';
import { db } from '../utils/db';

type Media = {
  url: string;
  fallbackUrl?: string;
  type: string;
  name: string;
  displayUrl?: string;
  fullUrl?: string;
  originalUrl?: string;
  originalName?: string;
};

function decodeHeaderFilename(headerValue: string | null, fallback: string): string {
  if (!headerValue) return fallback;
  try {
    return decodeURIComponent(headerValue);
  } catch {
    return fallback;
  }
}

export function Attachment({ id }: { id: string }) {
  const [media, setMedia] = useState<Media | null>(null);
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  const [dimensions, setDimensions] = useState<ImageDimensions>();

  const cached = dimensions?.id === id ? dimensions : undefined;

  useEffect(() => {
    let disposed = false;
    let objectUrl = '';
    let originalUrl = '';
    const controller = new AbortController();

    setMedia(null);
    setError('');

    const url = '/v2/media/' + encodeURIComponent(id);
    const originalEndpoint = url + '/original';

    const head = (target: string) =>
      fetch(target, { method: 'HEAD', signal: controller.signal }).catch(() => null);

    async function load() {
      try {
        const online = navigator.onLine;

        // Dispara leitura local e verificações remotas em paralelo desde o início
        const [local, size, remote, remoteOriginal] = await Promise.all([
          db.attachments.get(id),
          readImageDimensions(id),
          online ? head(url) : Promise.resolve(null),
          online ? head(originalEndpoint) : Promise.resolve(null),
        ]);

        if (disposed) return;
        if (size) setDimensions(size);

        const hasRemote = Boolean(remote?.ok);
        const hasRemoteOriginal = Boolean(remoteOriginal?.ok);

        if (local) {
          objectUrl = URL.createObjectURL(local.blob);
          if (local.original) originalUrl = URL.createObjectURL(local.original);

          const isImage = local.blob.type.startsWith('image/');
          const resolvedOriginalName = hasRemoteOriginal
            ? decodeHeaderFilename(
                remoteOriginal!.headers.get('X-Media-Original-Name'),
                local.originalName ?? local.name,
              )
            : local.originalName;

          setMedia({
            // Rede como fonte principal quando disponível; blob local como fallback
            url: hasRemote ? url : objectUrl,
            fallbackUrl: objectUrl,
            displayUrl: isImage && hasRemote ? url + '?preset=cover' : undefined,
            fullUrl: hasRemote ? url : undefined,
            type: local.blob.type,
            name: local.name,
            originalUrl: originalUrl || (hasRemoteOriginal ? originalEndpoint : undefined),
            originalName: resolvedOriginalName,
          });
          return;
        }

        if (!hasRemote) throw new Error('Anexo ainda não recebido.');

        const type = remote!.headers.get('Content-Type') || '';
        const isImage = type.startsWith('image/');

        setMedia({
          url,
          type,
          name: 'anexo',
          displayUrl: isImage ? url : undefined,
          fullUrl: url,
          ...(isImage && hasRemoteOriginal
            ? {
                originalUrl: originalEndpoint,
                originalName: decodeHeaderFilename(
                  remoteOriginal!.headers.get('X-Media-Original-Name'),
                  'original',
                ),
              }
            : {}),
        });
      } catch (err) {
        if (!disposed && !(err instanceof DOMException && err.name === 'AbortError')) {
          setError(err instanceof Error ? err.message : 'Não foi possível abrir o anexo.');
        }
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

  const handleDimensions = useCallback(
    (width: number, height: number) => {
      setDimensions((prev) => {
        if (prev?.id === id && prev.width === width && prev.height === height) return prev;
        void rememberImageDimensions(id, width, height);
        return { id, width, height };
      });
    },
    [id],
  );

  if (!media) {
    const isLoading = !error;
    return (
      <div
        className={
          isLoading
            ? 'flex min-h-16 w-full animate-pulse items-end rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground'
            : 'min-h-16 rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground'
        }
        style={
          isLoading && cached
            ? { aspectRatio: `${cached.width} / ${cached.height}`, maxHeight: '20rem' }
            : undefined
        }
        role="status"
        aria-busy={isLoading}
      >
        {isLoading ? (
          <span className="sr-only">Abrindo anexo…</span>
        ) : (
          <>
            {error}{' '}
            <Button variant="ghost" size="sm" onClick={() => retry((n) => n + 1)}>
              Tentar novamente
            </Button>
          </>
        )}
      </div>
    );
  }

  const isImage = media.type.startsWith('image/');

  return (
    <figure className="space-y-1 overflow-hidden rounded-lg">
      {isImage ? (
        <ImageViewer
          key={id}
          url={media.displayUrl ?? media.url}
          fallbackUrl={media.fallbackUrl ?? media.url}
          fullUrl={media.fullUrl}
          name={media.name}
          dimensions={cached}
          onDimensions={handleDimensions}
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
