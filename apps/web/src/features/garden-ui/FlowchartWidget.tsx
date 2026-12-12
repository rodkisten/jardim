import { DiagramWidget } from "./DiagramWidget";
import type { GardenBlock } from "./schema";

// Encode labels as Mermaid entity codes; never interpolate raw graph syntax.
function encodeLabel(value: string) {
  return Array.from(value)
    .map((character) =>
      /^[\p{L}\p{N} .·,:!?_-]$/u.test(character)
        ? character
        : "#" + character.codePointAt(0) + ";",
    )
    .join("");
}

export function FlowchartWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "flowchart" }>;
}) {
  const ids = new Map(block.nodes.map((node, index) => [node.id, "n" + index]));
  const nodes = block.nodes.map(
    (node) => ids.get(node.id) + '["' + encodeLabel(node.label) + '"]',
  );
  const edges = block.edges.map(
    (edge) =>
      ids.get(edge.from) +
      " --> " +
      (edge.label ? "|" + encodeLabel(edge.label) + "| " : "") +
      ids.get(edge.to),
  );
  return (
    <DiagramWidget
      block={{
        version: 1,
        id: block.id,
        type: "diagram",
        title: block.title,
        language: "mermaid",
        content: ["flowchart TD", ...nodes, ...edges].join("\n"),
      }}
    />
  );
}
