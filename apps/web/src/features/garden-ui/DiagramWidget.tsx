import { TechnicalContent } from "../../components/TechnicalContent";
import { type GardenBlock } from "./schema";

import { Frame } from "./widget-shared";
export function DiagramWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "diagram" }>;
}) {
  return (
    <Frame title={block.title}>
      <TechnicalContent language={block.language} source={block.content} />
    </Frame>
  );
}
