import { measureSync } from '../app/observability/performance';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import remarkStringify from 'remark-stringify';
import remarkLint from 'remark-lint';
import recommended from 'remark-preset-lint-recommended';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import type { Diagnostic } from '@codemirror/lint';

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkFrontmatter);
const formatter = parser().use(remarkStringify);
const analyzer = parser().use(remarkLint).use(recommended).use(remarkStringify);
const html = parser().use(remarkRehype).use(rehypeSanitize).use(rehypeStringify);

// Bound retained source and output sizes; edits naturally use a new cache key.
class MarkdownCache<T> {
  private readonly entries = new Map<string, { value: T; size: number }>();
  private size = 0;

  get(source: string, compute: () => T, measure: (value: T) => number): T {
    const hit = this.entries.get(source);
    if (hit) {
      this.entries.delete(source);
      this.entries.set(source, hit);
      return hit.value;
    }
    const value = compute();
    const size = source.length + measure(value);
    if (size > 256_000) return value;
    this.entries.set(source, { value, size });
    this.size += size;
    while (this.entries.size > 64 || this.size > 1_000_000) {
      const key = this.entries.keys().next().value;
      if (key === undefined) break;
      this.size -= this.entries.get(key)!.size;
      this.entries.delete(key);
    }
    return value;
  }
}

const htmlCache = new MarkdownCache<string>();
const gardenCache = new MarkdownCache<GardenMarkdownPart[]>();
const detectionCache = new MarkdownCache<boolean>();

export function formatMarkdown(source: string): string {
  return String(formatter.processSync(source));
}

export function renderMarkdown(source: string): string {
  return htmlCache.get(
    source,
    () => String(html.processSync(source)),
    (value) => value.length,
  );
}

export function markdownDiagnostics(source: string): Diagnostic[] {
  try {
    const file = analyzer.processSync(source);
    const diagnostics: Diagnostic[] = file.messages.map((message) => {
      const place = message.place;
      const start = place && 'start' in place ? place.start : place;
      const end = place && 'end' in place ? place.end : place;
      const from = Math.min(source.length, Math.max(0, start?.offset ?? 0));
      const to = Math.min(source.length, Math.max(from, end?.offset ?? from + 1));
      return {
        from,
        to,
        severity: 'warning',
        message: message.reason,
        source: message.ruleId ?? 'remark',
      };
    });
    visit(parser.parse(source), 'html', (node) => {
      const from = node.position?.start.offset ?? 0;
      const to = node.position?.end.offset ?? from;
      diagnostics.push({
        from,
        to,
        severity: 'warning',
        message: 'HTML bruto pode não ser preservado no editor visual.',
      });
    });
    return diagnostics;
  } catch (error) {
    return [
      {
        from: 0,
        to: Math.min(1, source.length),
        severity: 'error',
        message: error instanceof Error ? error.message : String(error),
      },
    ];
  }
}

/** Compare normalized syntax trees rather than whitespace or delimiter choices. */
export function markdownRoundTripMatches(source: string, converted: string): boolean {
  const normalize = (value: string) =>
    JSON.stringify(parser.parse(value), (key, item) => (key === 'position' ? undefined : item));
  return normalize(source) === normalize(converted);
}

/** Locate the first top-level block changed by the visual codec. */
export function describeMarkdownMismatch(source: string, converted: string): string {
  const original = parser.parse(source);
  const result = parser.parse(converted);
  const normalize = (node: unknown) =>
    JSON.stringify(node, (key, value) => (key === 'position' ? undefined : value));
  const index = original.children.findIndex(
    (node, i) => normalize(node) !== normalize(result.children[i]),
  );
  if (index === -1) return 'A conversão adicionou blocos ao documento.';
  const node = original.children[index];
  const start = node.position?.start;
  const location = start
    ? 'Linha ' + start.line + ', coluna ' + start.column
    : 'Bloco ' + (index + 1);
  const actual = result.children[index]?.type ?? 'ausente';
  return (
    location +
    ': bloco ' +
    node.type +
    ' convertido para ' +
    actual +
    '. O conteúdo ou a estrutura foi alterado. O original foi preservado.'
  );
}

export type GardenMarkdownPart =
  | { type: 'html'; html: string }
  | { type: 'garden'; source: string };

/** Only actual top-level fenced garden blocks are executable as declarative widgets.
 * Preserve Markdown references by retaining definitions when rendering each segment.
 */
export function gardenMarkdownParts(source: string): GardenMarkdownPart[] {
  return gardenCache
    .get(
      source,
      () => measureSync('garden.parse', () => computeGardenParts(source)),
      (parts) =>
        parts.reduce(
          (size, part) => size + (part.type === 'html' ? part.html.length : part.source.length),
          0,
        ),
    )
    .map((part) => ({ ...part }));
}

function computeGardenParts(source: string): GardenMarkdownPart[] {
  const tree = parser.parse(source);
  const definitions = tree.children.filter((node) => node.type === 'definition');
  const parts: GardenMarkdownPart[] = [];
  let pending: typeof tree.children = [];
  const flush = () => {
    if (!pending.length) return;
    const segment = { ...tree, children: [...pending, ...definitions] };
    parts.push({ type: 'html', html: html.stringify(html.runSync(segment)) });
    pending = [];
  };
  for (const node of tree.children) {
    if (node.type === 'code' && node.lang === 'garden') {
      flush();
      parts.push({ type: 'garden', source: node.value });
    } else if (node.type !== 'definition') pending.push(node);
  }
  flush();
  return parts;
}

/** Remove only matching top-level fenced blocks, preserving unrelated source bytes. */
export function removeGardenBlocks(source: string, matches: (value: string) => boolean): string {
  const ranges = parser.parse(source).children.flatMap((node) => {
    if (node.type !== 'code' || node.lang !== 'garden' || !matches(node.value)) return [];
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    return start === undefined || end === undefined ? [] : [{ start, end }];
  });
  return ranges
    .reverse()
    .reduce((body, range) => body.slice(0, range.start) + body.slice(range.end), source);
}

export function hasGardenMarkdown(source: string): boolean {
  return (
    source.includes('garden') &&
    detectionCache.get(
      source,
      () =>
        parser
          .parse(source)
          .children.some((node) => node.type === 'code' && node.lang === 'garden'),
      () => 1,
    )
  );
}
