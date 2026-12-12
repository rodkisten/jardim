import "photoswipe/style.css";
import { useEffect, useState } from "react";
import type { ComposerAttachment } from "../../../utils/composer-store";
import { VoicePlayer } from "../../../components/VoicePlayer";
export function MediaPreview({
  attachment,
}: {
  attachment: ComposerAttachment;
}) {
  const [url, setUrl] = useState("");
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFallback(false);
    setFailed(false);
  }, [attachment.blob]);
  const blob =
    fallback && attachment.original ? attachment.original : attachment.blob;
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
  if (type.startsWith("image/"))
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
          void import("photoswipe").then(({ default: PhotoSwipe }) => {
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
  if (type.startsWith("video/"))
    return (
      <video
        src={url}
        controls
        playsInline
        preload="metadata"
        className="h-28 w-full rounded-lg bg-black object-contain"
      />
    );
  if (type.startsWith("audio/"))
    return (
      <VoicePlayer
        id={attachment.id ?? attachment.name + attachment.lastModified}
        url={url}
        blob={blob}
      />
    );
  return null;
}
