import { useMemo } from "react";
import { Attachment } from "../../components/Attachment";
import { gardenMarkdownParts } from "../../utils/markdown-engine";
import { readTheme, themeStyle } from "./GardenMarkdown";
import { GardenWidget } from "./GardenWidget";
import { parseGardenBlock } from "./schema";

export function GardenTimelinePreview({
  source,
  scope,
}: {
  source: string;
  scope?: string;
}) {
  const parts = useMemo(() => gardenMarkdownParts(source), [source]);
  const theme = parts.flatMap((part) => {
    if (part.type !== "garden") return [];
    const result = readTheme(part.source);
    return result?.success ? [result.data] : [];
  })[0];
  const widgets = parts.flatMap((part) => {
    if (part.type !== "garden" || readTheme(part.source)?.success) return [];
    const result = parseGardenBlock(part.source);
    return result.ok ? [part.source] : [];
  });
  const intro = parts.find((part) => part.type === "html");
  const media = parts.find((part) => part.type === "media");
  return (
    <div className="garden-feed-preview space-y-2 font-sans text-sm">
      {intro?.type === "html" && (
        <div
          className="garden-feed-intro line-clamp-3"
          dangerouslySetInnerHTML={{ __html: intro.html }}
        />
      )}
      {media?.type === "media" && <Attachment id={media.id} />}
      {widgets.length > 0 && (
        <div
          className="not-prose garden-theme-scope relative max-h-80 overflow-hidden rounded-[20px]"
          style={theme ? themeStyle(theme) : undefined}
        >
          <div inert>
            <GardenWidget source={widgets[0]!} scope={scope} />
          </div>
        </div>
      )}
      {widgets.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {widgets.length === 1
            ? "1 bloco interativo"
            : `${widgets.length} blocos interativos`}
        </p>
      )}
    </div>
  );
}
