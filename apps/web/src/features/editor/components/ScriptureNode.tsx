import { Node, InputRule, nodePasteRule } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { Popover } from 'radix-ui';
import { Link } from '@tanstack/react-router';
import { LectioBiblePreview } from '../../faith/components/LectioBiblePreview';
import { parseScriptureReference } from '../../faith/pages/scripture-reference';

function ScriptureView({ node }: NodeViewProps) {
  const label = String(node.attrs.label ?? '');
  const reference = parseScriptureReference(label);
  if (!reference) return <NodeViewWrapper as="span">{label}</NodeViewWrapper>;
  const params = { book: reference.book, chapter: String(reference.chapter) };
  const path = '/fe/biblia/' + params.book + '/' + params.chapter + (reference.verses ? '/' + reference.verses : '');
  return (
    <NodeViewWrapper as="span" className="inline" contentEditable={false}>
      <Popover.Root>
        <Popover.Trigger asChild>
          <button type="button" className="inline rounded bg-muted px-1 font-medium text-foreground underline decoration-dotted underline-offset-4">
            {label}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" collisionPadding={12} sideOffset={8} className="z-[110] max-h-[70dvh] w-[min(26rem,calc(100vw-24px))] space-y-2 overflow-auto rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-xl">
            <LectioBiblePreview path={path} />
            <div className="flex flex-wrap gap-3 text-sm">
              <Link to="/fe/biblia/$book/$chapter" params={params} className="underline">Ler capítulo</Link>
              <Link to="/fe/biblia" className="underline">Bíblia inteira</Link>
              <Popover.Close className="ml-auto">Fechar</Popover.Close>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </NodeViewWrapper>
  );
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
