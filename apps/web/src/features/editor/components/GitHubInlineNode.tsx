import { Node, InputRule, PasteRule } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { GitHubWidget } from "../../garden-ui/GitHubWidget";
import { parseGitHubReference } from "../../garden-ui/github-reference";

const pattern = /https:\/\/github\.com\/[^\s<>()\[\]]+|[a-z0-9-]+\/[a-z0-9_.-]+@[a-f0-9]{7,40}\b/gi;

function reference(value: string) {
  const parsed = parseGitHubReference(value);
  return parsed && (parsed.kind === "commit" || parsed.kind === "pull" || parsed.kind === "repository") ? parsed : null;
}

function InlineView({ node }: NodeViewProps) {
  const parsed = reference(String(node.attrs.label ?? ""));
  return (
    <NodeViewWrapper as="span" contentEditable={false} className="inline-block align-baseline">
      {parsed ? <GitHubWidget block={{ version: 1, id: "github-inline", type: "github", kind: parsed.kind as "commit" | "pull" | "repository", url: parsed.url }} /> : String(node.attrs.label ?? "")}
    </NodeViewWrapper>
  );
}

export const GitHubInlineNode = Node.create({
  name: "jardimGitHubInline",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes() {
    return { label: { default: "" } };
  },
  parseHTML() {
    return [{ tag: "span[data-jardim-github]" }];
  },
  renderHTML({ node }) {
    return ["span", { "data-jardim-github": "", label: node.attrs.label }, String(node.attrs.label)];
  },
  renderText({ node }) {
    return String(node.attrs.label ?? "");
  },
  renderMarkdown(node) {
    return String(node.attrs?.label ?? "");
  },
  markdownTokenizer: {
    name: "jardimGitHubInline",
    level: "inline",
    start(src) {
      return src.search(/https:\/\/github\.com\/|[a-z0-9-]+\/[a-z0-9_.-]+@[a-f0-9]{7,40}\b/i);
    },
    tokenize(src) {
      const match = /^(?:https:\/\/github\.com\/[^\s<>()\[\]]+|[a-z0-9-]+\/[a-z0-9_.-]+@[a-f0-9]{7,40}\b)/i.exec(src);
      const label = match?.[0].replace(/[.,;!?]+$/, "");
      return label && reference(label) ? { type: "jardimGitHubInline", raw: label, label } : undefined;
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.createNode("jardimGitHubInline", { label: token.label });
  },
  addInputRules() {
    return [new InputRule({
      find: /[^\s]+ $/,
      handler: ({ state, range, match }) => {
        const label = match[0].slice(0, -1);
        if (!reference(label) || state.doc.resolve(range.from).parent.type.spec.code) return null;
        if (state.schema.marks.code && state.doc.rangeHasMark(range.from, range.to, state.schema.marks.code)) return null;
        state.tr.replaceWith(range.from, range.to, [this.type.create({ label }), state.schema.text(" ")]);
      },
    })];
  },
  addPasteRules() {
    return [new PasteRule({
      find: (text) => Array.from(text.matchAll(pattern)).flatMap((match) => {
        const label = match[0].replace(/[.,;!?]+$/, "");
        return reference(label) ? [{ index: match.index ?? 0, text: label, data: { label } }] : [];
      }),
      handler: ({ state, range, match }) => {
        if (state.doc.resolve(range.from).parent.type.spec.code) return null;
        if (state.schema.marks.code && state.doc.rangeHasMark(range.from, range.to, state.schema.marks.code)) return null;
        state.tr.replaceWith(range.from, range.to, this.type.create({ label: match[0] }));
      },
    })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(InlineView);
  },
});
