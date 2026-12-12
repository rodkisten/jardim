import type { GardenBlock } from "./schema";
import { Frame, MarkdownText } from "./widget-shared";

export function StudyCardWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "study-card" }>;
}) {
  return (
    <Frame title={block.title}>
      <div className="space-y-3">
        {block.image && (
          <figure className="m-0 space-y-1">
            <img
              src={block.image.url}
              alt={block.image.alt}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="max-h-80 w-full rounded-lg object-contain"
            />
            {block.image.caption && (
              <figcaption className="garden-ui-caption">
                {block.image.caption}
              </figcaption>
            )}
          </figure>
        )}
        {block.subtitle && (
          <p className="text-sm text-muted-foreground">{block.subtitle}</p>
        )}
        <MarkdownText source={block.content} />
      </div>
    </Frame>
  );
}
