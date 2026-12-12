import { Node, InputRule, PasteRule } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { ScriptureInline } from "../../garden-ui/ScriptureInline";
import { scanScriptureReferences } from "../../faith/pages/scripture-scanner";

function ScriptureView({ node }: NodeViewProps) {
  return (
    <NodeViewWrapper as="span" contentEditable={false}>
      <ScriptureInline label={String(node.attrs.label ?? "")} />
    </NodeViewWrapper>
  );
}

export const ScriptureNode = Node.create({
  name: "jardimScripture",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return { label: { default: "" } };
  },
  parseHTML() {
    return [{ tag: "span[data-jardim-scripture]" }];
  },
  renderHTML({ node }) {
    return [
      "span",
      { "data-jardim-scripture": "", label: node.attrs.label },
      String(node.attrs.label),
    ];
  },
  renderText({ node }) {
    return String(node.attrs.label ?? "");
  },
  renderMarkdown(node) {
    return String(node.attrs?.label ?? "");
  },
  addInputRules() {
    return [
      new InputRule({
        find: /[^\n]+ $/u,
        handler: ({ state, range, match }) => {
          const text = match[0].slice(0, -1);
          for (const { start, end, label } of scanScriptureReferences(text)) {
            if (end !== text.length) continue;
            const from = range.from + start;
            const to = range.to;
            if (state.doc.resolve(from).parent.type.spec.code) return null;
            if (
              state.schema.marks.code &&
              state.doc.rangeHasMark(from, to, state.schema.marks.code)
            )
              return null;
            if (
              state.schema.marks.link &&
              state.doc.rangeHasMark(from, to, state.schema.marks.link)
            )
              return null;
            const node = this.type.create({ label });
            state.tr.replaceWith(from, to, [node, state.schema.text(" ")]);
            return;
          }
          return null;
        },
      }),
    ];
  },
  addPasteRules() {
    return [
      new PasteRule({
        find: (text) =>
          scanScriptureReferences(text).map(({ start, label }) => ({
            index: start,
            text: label,
            data: { label },
          })),
        handler: ({ state, range, match }) => {
          if (state.doc.resolve(range.from).parent.type.spec.code) return null;
          if (
            state.schema.marks.code &&
            state.doc.rangeHasMark(
              range.from,
              range.to,
              state.schema.marks.code,
            )
          )
            return null;
          if (
            state.schema.marks.link &&
            state.doc.rangeHasMark(
              range.from,
              range.to,
              state.schema.marks.link,
            )
          )
            return null;
          state.tr.replaceWith(
            range.from,
            range.to,
            this.type.create({ label: match[0] }),
          );
        },
      }),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ScriptureView);
  },
});
