import "./media-motion.css";
import { useRef, useState } from "react";
import { X, Maximize2 } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
export function ImageViewer({
  url,
  name,
  fallbackUrl,
  fullUrl,
  dimensions,
  onDimensions,
  immersive = false,
}: {
  url: string;
  immersive?: boolean;
  name: string;
  fallbackUrl?: string;
  fullUrl?: string;
  dimensions?: { width: number; height: number };
  onDimensions?: (width: number, height: number) => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [fullFailed, setFullFailed] = useState(false);
  const source = fallback && fallbackUrl ? fallbackUrl : url;
  const dialog = useRef<HTMLDialogElement>(null);
  if (failed) {
    return (
      <div
        role="status"
        className="flex items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs text-muted-foreground"
      >
        <span>Imagem indisponível</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setFailed(false);
            setLoaded(false);
            setFallback(false);
            setAttempt((value) => value + 1);
          }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }
  if (immersive) return (
    <img key={attempt} src={source} alt={name} decoding="async"
      className="mx-auto max-h-[calc(100dvh-15rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full select-none object-contain"
      onError={() => { if (!fallback && fallbackUrl && fallbackUrl !== url) setFallback(true); else setFailed(true); }} />
  );
  return (
    <>
      <button
        type="button"
        className="jardim-image-stage relative block w-full overflow-hidden rounded-lg"
        style={
          dimensions
            ? {
                aspectRatio: `${dimensions.width} / ${dimensions.height}`,
                maxHeight: "20rem",
              }
            : undefined
        }
        aria-busy={!loaded && !failed}
        disabled={failed || !loaded}
        aria-label={"Ampliar " + name}
        onClick={() => {
          setExpanded(true);
          dialog.current?.showModal();
        }}
      >
        <img
          key={attempt}
          className={
            "jardim-image-preview max-h-80 w-full rounded-lg object-contain " +
            (loaded ? "is-loaded" : "")
          }
          onLoad={(event) => {
            setLoaded(true);
            onDimensions?.(
              event.currentTarget.naturalWidth,
              event.currentTarget.naturalHeight,
            );
          }}
          onError={() => {
            setLoaded(false);
            if (!fallback && fallbackUrl && fallbackUrl !== url)
              setFallback(true);
            else setFailed(true);
          }}
          decoding="async"
          width={dimensions?.width}
          height={dimensions?.height}
          style={
            dimensions
              ? { height: "100%", position: "absolute", inset: 0 }
              : { height: "auto" }
          }
          src={source}
          alt={name}
          loading="lazy"
        />
        {!loaded && !failed && (
          <span
            aria-hidden="true"
            className="jardim-skeleton absolute inset-0 rounded-lg"
          />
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
        onClose={() => setExpanded(false)}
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
          {expanded && (
            <img
              src={fullFailed || fallback ? source : (fullUrl ?? source)}
              onError={() => setFullFailed(true)}
              alt={name}
              className="min-h-0 flex-1 object-contain"
            />
          )}
        </div>
      </dialog>
    </>
  );
}
