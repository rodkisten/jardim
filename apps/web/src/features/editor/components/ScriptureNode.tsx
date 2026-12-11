import { Node, InputRule, nodePasteRule } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { ScriptureInline } from '../../garden-ui/ScriptureInline';
import { parseScriptureReference } from '../../faith/pages/scripture-reference';

function ScriptureView({ node }: NodeViewProps) {
  return <NodeViewWrapper as="span" contentEditable={false}><ScriptureInline label={String(node.attrs.label ?? '')} /></NodeViewWrapper>;
}

// Convert explicit verse references only after a terminating space.
const pattern = String.raw`(?<![\p{L}\d])([1-3]?\s*[\p{L}]+(?:\s+[\p{L}]+){0,3}\s+\d{1,3}\s*[:,]\s*\d{1,3}(?:[-–]\d{1,3})?)`;

export const ScriptureNode = Node.create({
  name: 'jardimScripture',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return { label: { default: '' } };
  },
  parseHTML() {
    return [{ tag: 'span[data-jardim-scripture]' }];
  },
  renderHTML({ node }) {
    return ['span', { 'data-jardim-scripture': '', label: node.attrs.label }, String(node.attrs.label)];
  },
  renderText({ node }) {
    return String(node.attrs.label ?? '');
  },
  renderMarkdown(node) {
    return String(node.attrs?.label ?? '');
  },
  addInputRules() {
    return [
      new InputRule({
        find: /[^\n]+ $/u,
        handler: ({ state, range, match }) => {
          const text = match[0].slice(0, -1);
          // Try suffixes, so surrounding prose is never consumed.
          const candidates = [0, ...Array.from(text.matchAll(/\s+/g), (m) => m.index! + m[0].length)];
          for (const offset of candidates) {
            const label = text.slice(offset);
            if (!parseScriptureReference(label)?.verses) continue;
            const from = range.from + offset;
            const to = range.to;
            if (state.doc.resolve(from).parent.type.spec.code) return null;
            if (state.schema.marks.code && state.doc.rangeHasMark(from, to, state.schema.marks.code)) return null;
            if (state.schema.marks.link && state.doc.rangeHasMark(from, to, state.schema.marks.link)) return null;
            const node = this.type.create({ label });
            state.tr.replaceWith(from, to, [node, state.schema.text(' ')]);
            return;
          }
          return null;
        },
      }),
    ];
  },
  addPasteRules() {
    return [nodePasteRule({
      find: new RegExp(pattern + '(?![\\p{L}\\d:-])', 'gu'),
      type: this.type,
      getAttributes: (match) => parseScriptureReference(match[1] ?? '') ? { label: match[1] } : false,
    })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ScriptureView);
  },
});
