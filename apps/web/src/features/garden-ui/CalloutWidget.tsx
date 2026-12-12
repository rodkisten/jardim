import { type GardenBlock } from "./schema";

import { MarkdownText, toneLabel, toneIcon, Frame } from "./widget-shared";
export function CalloutWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "callout" }>;
}) {
  const Icon = toneIcon[block.variant];
  return (
    <Frame title={block.title} icon={<Icon />} tone={block.variant}>
      {block.title !== toneLabel[block.variant] && (
        <span className="garden-ui-caption garden-ui-tone">
          {toneLabel[block.variant]}
        </span>
      )}
      <MarkdownText source={block.content} />
    </Frame>
  );
}
