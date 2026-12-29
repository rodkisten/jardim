import { ImageOcrPanel } from "../../../components/ImageOcrPanel";
import type { ComposerAttachment } from "../../../utils/composer-store";

export function InlineMediaOcr({
  attachment,
  privateMedia,
}: {
  attachment?: ComposerAttachment;
  privateMedia: boolean;
}) {
  if (
    privateMedia ||
    !attachment?.id ||
    !attachment.blob.type.startsWith("image/")
  )
    return null;
  return (
    <div className="mt-2 font-sans">
      <ImageOcrPanel id={attachment.id} />
    </div>
  );
}
