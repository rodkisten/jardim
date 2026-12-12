import type { Editor } from "@tiptap/core";
import { readTheme } from "../../garden-ui/GardenMarkdown";
import { gardenMarkdownParts } from "../../../utils/markdown-engine";

export function applyNoteTheme(editor: Editor, source: string) {
  const block = gardenMarkdownParts(source).find(
    (part) => part.type === "garden" && readTheme(part.source)?.success,
  );
  const { state } = editor;
  const positions: { from: number; to: number; source: string }[] = [];
  state.doc.forEach((node, offset) => {
    if (
      node.type.name === "codeBlock" &&
      node.attrs.language === "garden" &&
      readTheme(node.textContent)?.success
    ) {
      positions.push({
        from: offset,
        to: offset + node.nodeSize,
        source: node.textContent,
      });
    }
  });
  if (positions.length === 0 && !block) return;
  if (
    positions.length === 1 &&
    block?.type === "garden" &&
    positions[0]?.source === block.source
  )
    return;
  const tr = state.tr;
  for (const { from, to } of positions.reverse()) tr.delete(from, to);
  if (block?.type === "garden") {
    const node = state.schema.nodes.codeBlock.create(
      { language: "garden" },
      state.schema.text(block.source),
    );
    tr.insert(0, node);
  }
  if (tr.docChanged) editor.view.dispatch(tr);
}
