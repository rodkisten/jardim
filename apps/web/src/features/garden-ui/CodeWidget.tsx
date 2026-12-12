import { Code2 } from "lucide-react";
import type { GardenBlock } from "./schema";
import { Frame } from "./widget-shared";

export function CodeWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "code" }>;
}) {
  return (
    <Frame title={block.language} icon={<Code2 />}>
      <pre className="garden-ui-code">
        <code>{block.content}</code>
      </pre>
    </Frame>
  );
}
