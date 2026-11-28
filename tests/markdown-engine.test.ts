import { describe, expect, it } from 'vitest';
import { formatMarkdown, markdownDiagnostics, renderMarkdown } from '../apps/web/src/utils/markdown-engine';

describe('Markdown workbench', () => {
  const diary = '# 🌻 Diário\n\n| Projeto | Status |\n| --- | --- |\n| Orb | Ativo |\n\n- [ ] Revisar CI\n- [x] Publicar\n\n> Memória\n';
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
    expect(markdownDiagnostics(diary).every((d) => d.from >= 0 && d.to <= diary.length && d.severity === 'warning')).toBe(true);
  });
});
