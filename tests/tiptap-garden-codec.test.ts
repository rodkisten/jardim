import { MarkdownManager } from '@tiptap/markdown';
import { TableKit } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';
import { describe, expect, it } from 'vitest';
import { createMarkdownCodec } from '../apps/web/src/features/diary/lib/markdown-codec';
import { gardenTemplates, createGardenBlock } from '../apps/web/src/features/garden-ui/catalog';
import { markdownRoundTripMatches } from '../apps/web/src/utils/markdown-engine';

const manager = createMarkdownCodec();
const fence = (value: string) => '\x60\x60\x60garden\n' + value + '\n\x60\x60\x60';

describe('TipTap Garden Markdown codec', () => {
  it.each(gardenTemplates.map((template) => [template.block.type, template] as const))(
    'preserves %s block payload',
    (_type, template) => {
      const payload = JSON.stringify(createGardenBlock(template), null, 2);
      const source = '# Memória\n\n' + fence(payload);
      const parsed = manager.parse(source);
      const block = parsed.content?.find((node) => node.type === 'codeBlock');
      expect(block?.attrs?.language).toBe('garden');
      expect(block?.content?.map((node) => node.text).join('')).toBe(payload);
      expect(markdownRoundTripMatches(source, manager.serialize(parsed))).toBe(true);
    },
  );
  it('preserves opaque future blocks without schema coercion', () => {
    const source = fence(JSON.stringify({ type: 'future-widget', unknown: { value: 42 } }));
    expect(markdownRoundTripMatches(source, manager.serialize(manager.parse(source)))).toBe(true);
  });
});

describe('mixed diary Markdown', () => {
  it('preserves a GFM table alongside a Garden checklist and heading', () => {
    const codec = new MarkdownManager({ extensions: [StarterKit, TableKit] });
    const payload = JSON.stringify({ version: 1, id: 'diary-checklist', type: 'checklist', title: 'Hoje', items: [{ id: 'one', label: 'Validar', checked: false }] });
    const source = ['# Diário', '| Prioridade | Projeto |', '| --- | --- |', '| P0 | Jardim |', '', fence(payload), '', '## Próximos passos'].join('\n');
    const parsed = codec.parse(source);
    expect(parsed.content?.some((node) => node.type === 'table')).toBe(true);
    expect(parsed.content?.find((node) => node.type === 'codeBlock')?.content?.map((node) => node.text).join('')).toBe(payload);
    expect(markdownRoundTripMatches(source, codec.serialize(parsed))).toBe(true);
  });
});
