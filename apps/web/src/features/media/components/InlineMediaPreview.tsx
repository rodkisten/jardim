import type { ComposerAttachment } from "../../../utils/composer-store";
import { InlineMediaPlayback } from "./InlineMediaPlayback";

export function InlineMediaPreview({
  attachment,
  fallbackId,
  url,
  original,
  broken,
  privateMedia,
  onOriginal,
  onBroken,
}: {
  attachment?: ComposerAttachment;
  fallbackId: string;
  url: string;
  original: boolean;
  broken: boolean;
  privateMedia: boolean;
  onOriginal: () => void;
  onBroken: () => void;
}) {
  if (!url || !attachment) return null;
  if (!attachment.blob.type.startsWith("image/"))
    return (
      <InlineMediaPlayback
        id={attachment.id ?? fallbackId}
        url={url}
        mime={attachment.blob.type}
        privateMedia={privateMedia}
      />
    );
  if (broken)
    return (
      <p role="status" className="p-3 text-xs text-muted-foreground">
        Prévia indisponível. O arquivo foi preservado.
      </p>
    );
  return (
    <img
      src={url}
      alt={attachment.name}
      onError={() => {
        if (!original && attachment.original) onOriginal();
        else onBroken();
      }}
      className="w-full rounded-lg object-contain"
    />
  );
}
