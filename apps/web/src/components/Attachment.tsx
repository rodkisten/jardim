import { reportDuration } from "../app/observability/performance";
import { useNearViewport } from "../hooks/useNearViewport";
import { VideoPlayer } from "./VideoPlayer";
import { VoicePlayer } from "./VoicePlayer";
import { AudioTargetContext } from "./audio-target-context";
import { ImageOcrPanel } from "./ImageOcrPanel";
import { ImageViewer } from "./ImageViewer";
import { createContext, useContext, useCallback, useEffect, useState } from "react";

export const HideInlineAudio = createContext(false); 
import { Button } from "@rodkisten/girassol/react";
import {
  readImageDimensions,
  rememberImageDimensions,
  type ImageDimensions,
} from "../utils/image-dimensions";
import { db } from "../utils/db";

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

function decodeHeaderFilename(
  headerValue: string | null,
  fallback: string,
): string {
  if (!headerValue) return fallback;
  try {
    return decodeURIComponent(headerValue);
  } catch {
    return fallback;
  }
}

export function Attachment({ id, audioOnly = false }: { id: string; audioOnly?: boolean }) {
  const hideAudio = useContext(HideInlineAudio);
  const { ref, ready } = useNearViewport<HTMLDivElement>("320px");
  const target = useContext(AudioTargetContext);
  const shouldLoad = ready || target.audioId === id;
  const [media, setMedia] = useState<Media | null>(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [dimensions, setDimensions] = useState<ImageDimensions>();

  const cached = dimensions?.id === id ? dimensions : undefined;

  useEffect(() => {
    if (!shouldLoad) return;
    const started = performance.now();
    let reported = false;
    const finish = (failed = false) => {
      if (disposed || reported) return;
      reported = true;
      reportDuration("media.load", started, failed);
    };
    let disposed = false;
    let objectUrl = "";
    let originalUrl = "";
    const controller = new AbortController();

    setMedia(null);
    setError("");

    const url = "/v2/media/" + encodeURIComponent(id);
    const originalEndpoint = url + "/original";

    const head = (target: string) =>
      fetch(target, { method: "HEAD", signal: controller.signal }).catch(
        () => null,
      );

    async function load() {
      try {
        const online = navigator.onLine;

        const [local, size] = await Promise.all([
          db.attachments.get(id),
          readImageDimensions(id).catch(() => undefined),
        ]);
        if (disposed) return;
        if (size) setDimensions(size);

        if (local) {
          objectUrl = URL.createObjectURL(local.blob);
          if (local.original) originalUrl = URL.createObjectURL(local.original);
          const isImage = local.blob.type.startsWith("image/");
          setMedia({
            url: objectUrl,
            fallbackUrl: objectUrl,
            displayUrl:
              isImage && online && local.uploaded
                ? url + "?preset=cover"
                : undefined,
            fullUrl: online && local.uploaded ? url : undefined,
            type: local.blob.type,
            name: local.name,
            originalUrl: originalUrl || undefined,
            originalName: local.originalName,
          });
          finish();
          if (online && local.uploaded && !originalUrl && isImage) {
            const remoteOriginal = await head(originalEndpoint);
            if (!disposed && remoteOriginal?.ok) {
              setMedia((current) =>
                current
                  ? {
                      ...current,
                      originalUrl: originalEndpoint,
                      originalName: decodeHeaderFilename(
                        remoteOriginal.headers.get("X-Media-Original-Name"),
                        local.originalName ?? local.name,
                      ),
                    }
                  : current,
              );
            }
          }
          return;
        }

        const remote = online ? await head(url) : null;
        if (disposed) return;
        const hasRemote = Boolean(remote?.ok);
        if (!hasRemote) throw new Error("Anexo ainda não recebido.");

        const type = remote!.headers.get("Content-Type") || "";
        const isImage = type.startsWith("image/");

        setMedia({
          url,
          type,
          name: "anexo",
          displayUrl: isImage ? url : undefined,
          fullUrl: url,
        });
        finish();
        if (isImage) {
          const original = await head(originalEndpoint);
          if (!disposed && original?.ok)
            setMedia((current) =>
              current
                ? {
                    ...current,
                    originalUrl: originalEndpoint,
                    originalName: decodeHeaderFilename(
                      original.headers.get("X-Media-Original-Name"),
                      "original",
                    ),
                  }
                : current,
            );
        }
      } catch (err) {
        if (
          !disposed &&
          !(err instanceof DOMException && err.name === "AbortError")
        ) {
          finish(true);
          setError(
            err instanceof Error
              ? err.message
              : "Não foi possível abrir o anexo.",
          );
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
  }, [id, attempt, shouldLoad]);

  const handleDimensions = useCallback(
    (width: number, height: number) => {
      setDimensions((prev) => {
        if (prev?.id === id && prev.width === width && prev.height === height)
          return prev;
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
        ref={ref}
        className={
          isLoading
            ? "flex min-h-16 w-full animate-pulse items-end rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground"
            : "min-h-16 rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground"
        }
        style={
          isLoading && cached
            ? {
                aspectRatio: `${cached.width} / ${cached.height}`,
                maxHeight: "20rem",
              }
            : undefined
        }
        role="status"
        aria-busy={isLoading}
      >
        {isLoading ? (
          <span className="sr-only">Abrindo anexo…</span>
        ) : (
          <>
            {error}{" "}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => retry((n) => n + 1)}
            >
              Tentar novamente
            </Button>
          </>
        )}
      </div>
    );
  }

  const isImage = media.type.startsWith("image/");
  const isAudio = media.type.startsWith("audio/");
  if ((audioOnly && !isAudio) || (!audioOnly && hideAudio && isAudio)) return null;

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
      ) : media.type.startsWith("video/") ? (
        <VideoPlayer id={id} url={media.url} />
      ) : media.type.startsWith("audio/") ? (
        <VoicePlayer id={id} url={media.url} />
      ) : null}
      {isImage && <ImageOcrPanel id={id} />}
      <figcaption>
        <a
          className="text-xs text-primary"
          href={media.originalUrl ?? media.url}
          download={media.originalName ?? media.name}
        >
          {media.originalUrl ? "Baixar original" : "Baixar arquivo"}
        </a>
      </figcaption>
    </figure>
  );
}
