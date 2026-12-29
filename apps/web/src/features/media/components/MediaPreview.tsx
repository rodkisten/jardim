import "photoswipe/style.css";
import { useEffect, useState } from "react";
import type { ComposerAttachment } from "../../../utils/composer-store";
import { draftMediaId } from "../../../utils/composer-cloud-media";
import { VoicePlayer } from "../../../components/VoicePlayer";
export function MediaPreview({
  attachment,
  localOnly = false,
}: {
  attachment: ComposerAttachment;
  localOnly?: boolean;
}) {
  const [url, setUrl] = useState("");
  const [identity, setIdentity] = useState<{ blob: Blob; id: string }>();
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
  useEffect(() => {
    if (!blob.type.startsWith("audio/")) return;
    let active = true;
    void draftMediaId(blob).then((id) => { if (active) setIdentity({ blob, id }); }).catch(() => { if (active) setIdentity({ blob, id: attachment.id ?? attachment.name + attachment.lastModified }); });
    return () => { active = false; };
  }, [blob, attachment.id, attachment.name, attachment.lastModified]);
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
  if (type.startsWith("audio/") && identity?.blob === blob)
    return (
      <VoicePlayer
        localOnly={localOnly}
        id={identity.id}
        url={url}
      />
    );
  return null;
}
