import './media-motion.css';
import { useRef, useState } from 'react';
import { X, Maximize2 } from 'lucide-react';
import { Button } from '@rodkisten/girassol/react';
export function ImageViewer({
  url,
  name,
  dimensions,
  onDimensions,
}: {
  url: string;
  name: string;
  dimensions?: { width: number; height: number };
  onDimensions?: (width: number, height: number) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="jardim-image-stage relative block w-full overflow-hidden rounded-lg"
        style={
          dimensions
            ? { aspectRatio: `${dimensions.width} / ${dimensions.height}`, maxHeight: '20rem' }
            : undefined
        }
        aria-busy={!loaded && !failed}
        disabled={failed || !loaded}
        aria-label={'Ampliar ' + name}
        onClick={() => dialog.current?.showModal()}
      >
        <img
          className={
            'jardim-image-preview max-h-80 w-full rounded-lg object-contain ' +
            (loaded ? 'is-loaded' : '')
          }
          onLoad={(event) => {
            setLoaded(true);
            onDimensions?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
          }}
          onError={() => setFailed(true)}
          decoding="async"
          width={dimensions?.width}
          height={dimensions?.height}
          style={
            dimensions ? { height: '100%', position: 'absolute', inset: 0 } : { height: 'auto' }
          }
          src={url}
          alt={name}
          loading="lazy"
        />
        {!loaded && !failed && (
          <span aria-hidden="true" className="jardim-skeleton absolute inset-0 rounded-lg" />
        )}
        {failed && (
          <span role="status" className="block p-4 text-xs text-muted-foreground">
            Imagem indisponível
          </span>
        )}
        <span
          hidden={!loaded || failed}
          className="absolute bottom-2 right-2 rounded bg-background/80 p-2"
        >
          <Maximize2 className="size-4" />
        </span>
      </button>
      <dialog
        ref={dialog}
        className="jardim-image-dialog fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-background text-foreground backdrop:bg-black/90"
      >
        <div className="flex h-full flex-col p-3">
          <div className="flex items-center justify-between">
            <span className="truncate text-sm">{name}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Fechar imagem"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </Button>
          </div>
          <img src={url} alt={name} className="min-h-0 flex-1 object-contain" />
        </div>
      </dialog>
    </>
  );
}
