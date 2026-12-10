 M apps/web/src/features/garden-ui/GardenCodeViews.tsx
 M apps/web/src/features/memory/components/RichMemory.tsx
 M tests/markdown-engine.test.ts
import { describe, expect, it } from 'vitest';
import {
  formatMarkdown,
  gardenMarkdownParts,
  markdownDiagnostics,
  markdownRoundTripMatches,
  renderMarkdown,
} from '../apps/web/src/utils/markdown-engine';

describe('Markdown workbench', () => {
  const diary =
    '# 🌻 Diário\n\n| Projeto | Status |\n| --- | --- |\n| Orb | Ativo |\n\n- [ ] Revisar CI\n- [x] Publicar\n\n> Memória\n';
  it('preserves tables and tasks through formatting', () => {
    const html = renderMarkdown(formatMarkdown(diary));
    expect(html).toContain('<table>');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('Revisar CI');
    expect(html).toContain('<blockquote>');
  });
  it('sanitizes unsafe links and raw HTML', () => {
    const html = renderMarkdown('[link](javascript:alert%281%29)\n\n<script>alert(1)</script>');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('<script>');
  });
  it('returns bounded diagnostics without blocking ordinary Markdown', () => {
    expect(
      markdownDiagnostics(diary).every(
        (d) => d.from >= 0 && d.to <= diary.length && d.severity === 'warning',
      ),
    ).toBe(true);
  });
});

describe('Markdown round-trip guard', () => {
  it('accepts equivalent heading and emphasis delimiters', () => {
    expect(markdownRoundTripMatches('# Diário\n\n**texto**', '# Diário\n\n__texto__\n')).toBe(true);
  });
  it('detects lost task state and missing table rows', () => {
    expect(markdownRoundTripMatches('- [x] Feito', '- [ ] Feito')).toBe(false);
    expect(markdownRoundTripMatches('| A |\n| --- |\n| B |', '| A |\n| --- |')).toBe(false);
  });
  it('detects missing frontmatter and links', () => {
    expect(markdownRoundTripMatches('---\ntitle: Diário\n---\n\nTexto', 'Texto')).toBe(false);
    expect(markdownRoundTripMatches('[site](https://example.com)', 'site')).toBe(false);
  });
});

describe('legacy diary formatting', () => {
  it('renders spaced table rows without modifying fenced payloads', () => {
    const source = '| A | B |\n\n| --- | --- |\n\n| 1 | 2 |';
    expect(renderMarkdown(source)).toContain('<table>');
    expect(markdownRoundTripMatches(source, source.replaceAll('\n\n', '\n'))).toBe(true);
    expect(renderMarkdown('\x60\x60\x60text\n' + source + '\n\x60\x60\x60')).not.toContain(
      '<table>',
    );
  });
  it('accepts loose versus tight lists but rejects changed items', () => {
    expect(markdownRoundTripMatches('- A\n\n- B', '- A\n- B')).toBe(true);
    expect(markdownRoundTripMatches('- A\n\n- B', '- A\n- C')).toBe(false);
  });
});

it('preserves Mermaid source in rich Markdown segments', () => {
  const diagram = 'flowchart TD\n A --> B';
  const source = '# Architecture\n\n' + '\x60\x60\x60mermaid\n' + diagram + '\n\x60\x60\x60';
  expect(gardenMarkdownParts(source)[1]).toEqual({ type: 'mermaid', source: diagram });
});
