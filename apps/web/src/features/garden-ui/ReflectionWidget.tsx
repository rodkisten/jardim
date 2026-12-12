import { Quote } from "lucide-react";
import { type GardenBlock } from "./schema";

import { MarkdownText, Frame } from "./widget-shared";
export function ReflectionWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "reflection" }>;
}) {
  return (
    <Frame title={block.title} icon={<Quote />}>
      <MarkdownText source={block.content} />
    </Frame>
  );
}
