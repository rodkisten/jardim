import { parseSocialMarker } from "./social-marker";
import { mediaMarkerId } from "./markdown-media";
import { measureSync } from "../app/observability/performance";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import remarkStringify from "remark-stringify";
import remarkLint from "remark-lint";
import recommended from "remark-preset-lint-recommended";
import remarkRehype from "remark-rehype";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import { visit } from "unist-util-visit";
import type { Diagnostic } from "@codemirror/lint";

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkFrontmatter);
const formatter = parser().use(remarkStringify);
const analyzer = parser().use(remarkLint).use(recommended).use(remarkStringify);
const html = parser()
  .use(remarkRehype)
  .use(rehypeSanitize)
  .use(
    () =>
      (
        tree: import("unified").Plugin extends never
          ? never
          : Parameters<NonNullable<ReturnType<typeof rehypeSanitize>>>[0],
      ) => {
        visit(tree, "element", (node, index, parent) => {
          if (node.tagName !== "table" || index === undefined || !parent)
            return;
          parent.children[index] = {
            type: "element",
            tagName: "div",
            properties: {
              className: ["jardim-table-scroll"],
              tabIndex: 0,
              role: "region",
              ariaLabel: "Tabela com rolagem horizontal",
            },
            children: [node],
          };
          return "skip";
        });
      },
  )
  .use(rehypeStringify);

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

/** Repair only isolated pipe-table paragraphs outside fenced code. */
export function normalizeLegacyTables(source: string): string {
  const tree = parser.parse(source);
  const ranges: { start: number; end: number; value: string }[] = [];
  const nodes = tree.children;
  const row = (i: number) => {
    const node = nodes[i];
    if (node?.type !== "paragraph") return "";
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return "";
    const value = source.slice(start, end);
    return /^\|[^\n]+\|[ \t]*$/.test(value) ? value : "";
  };
  for (let i = 0; i + 1 < nodes.length; i++) {
    const header = row(i);
    const separator = row(i + 1);
    if (!header || !/^\|(?:[ \t]*:?-{3,}:?[ \t]*\|)+[ \t]*$/.test(separator))
      continue;
    const rows = [header, separator];
    let end = i + 1;
    while (row(end + 1)) rows.push(row(++end));
    if (rows.length < 3) continue;
    const startOffset = nodes[i].position?.start.offset;
    const endOffset = nodes[end].position?.end.offset;
    if (startOffset !== undefined && endOffset !== undefined) {
      const value = rows.join("\n");
      if (parser.parse(value).children[0]?.type === "table")
        ranges.push({ start: startOffset, end: endOffset, value });
    }
    i = end;
  }
  return ranges
    .reverse()
    .reduce(
      (value, range) =>
        value.slice(0, range.start) + range.value + value.slice(range.end),
      source,
    );
}

export function formatMarkdown(source: string): string {
  return String(formatter.processSync(normalizeLegacyTables(source)));
}

export function renderMarkdown(source: string): string {
  return htmlCache.get(
    source,
    () => String(html.processSync(normalizeLegacyTables(source))),
    (value) => value.length,
  );
}

export function markdownDiagnostics(source: string): Diagnostic[] {
  try {
    const file = analyzer.processSync(source);
    const diagnostics: Diagnostic[] = file.messages.map((message) => {
      const place = message.place;
      const start = place && "start" in place ? place.start : place;
      const end = place && "end" in place ? place.end : place;
      const from = Math.min(source.length, Math.max(0, start?.offset ?? 0));
      const to = Math.min(
        source.length,
        Math.max(from, end?.offset ?? from + 1),
      );
      return {
        from,
        to,
        severity: "warning",
        message: message.reason,
        source: message.ruleId ?? "remark",
      };
    });
    visit(parser.parse(source), "html", (node) => {
      const from = node.position?.start.offset ?? 0;
      const to = node.position?.end.offset ?? from;
      diagnostics.push({
        from,
        to,
        severity: "warning",
        message: "HTML bruto pode não ser preservado no editor visual.",
      });
    });
    return diagnostics;
  } catch (error) {
    return [
      {
        from: 0,
        to: Math.min(1, source.length),
        severity: "error",
        message: error instanceof Error ? error.message : String(error),
      },
    ];
  }
}

/** Compare normalized syntax trees rather than whitespace or delimiter choices. */
export function markdownRoundTripMatches(
  source: string,
  converted: string,
): boolean {
  const normalize = (value: string) =>
    JSON.stringify(parser.parse(normalizeLegacyTables(value)), (key, item) =>
      key === "position" || key === "spread" ? undefined : item,
    );
  return normalize(source) === normalize(converted);
}

/** Locate the first top-level block changed by the visual codec. */
export function describeMarkdownMismatch(
  source: string,
  converted: string,
): string {
  const original = parser.parse(source);
  const result = parser.parse(converted);
  const normalize = (node: unknown) =>
    JSON.stringify(node, (key, value) =>
      key === "position" ? undefined : value,
    );
  const index = original.children.findIndex(
    (node, i) => normalize(node) !== normalize(result.children[i]),
  );
  if (index === -1) return "A conversão adicionou blocos ao documento.";
  const node = original.children[index];
  const start = node.position?.start;
  const location = start
    ? "Linha " + start.line + ", coluna " + start.column
    : "Bloco " + (index + 1);
  const actual = result.children[index]?.type ?? "ausente";
  return (
    location +
    ": bloco " +
    node.type +
    " convertido para " +
    actual +
    ". O conteúdo ou a estrutura foi alterado. O original foi preservado."
  );
}

export type GardenMarkdownPart =
  | { type: "html"; html: string }
  | { type: "social"; source: string }
  | { type: "media"; source: string; id: string }
  | { type: "garden"; source: string }
  | { type: "mermaid"; source: string }
  | { type: "code"; source: string; language: string };

/** Only actual top-level fenced garden blocks are executable as declarative widgets.
 * Preserve Markdown references by retaining definitions when rendering each segment.
 */
export function gardenMarkdownParts(source: string): GardenMarkdownPart[] {
  return gardenCache
    .get(
      source,
      () => measureSync("garden.parse", () => computeGardenParts(source)),
      (parts) =>
        parts.reduce(
          (size, part) =>
            size +
            (part.type === "html" ? part.html.length : part.source.length),
          0,
        ),
    )
    .map((part) => ({ ...part }));
}

function computeGardenParts(source: string): GardenMarkdownPart[] {
  const normalized = normalizeLegacyTables(source);
  const tree = parser.parse(normalized);
  const definitions = tree.children.filter(
    (node) => node.type === "definition",
  );
  const parts: GardenMarkdownPart[] = [];
  let pending: typeof tree.children = [];
  const flush = () => {
    if (!pending.length) return;
    const segment = { ...tree, children: [...pending, ...definitions] };
    parts.push({ type: "html", html: html.stringify(html.runSync(segment)) });
    pending = [];
  };
  for (const node of tree.children) {
    if (node.type === "code") {
      flush();
      if (node.lang === "garden" || node.lang === "mermaid") {
        parts.push({ type: node.lang, source: node.value });
      } else {
        parts.push({
          type: "code",
          source: node.value,
          language: node.lang || "plaintext",
        });
      }
    } else if (node.type === "paragraph") {
      const start = node.position?.start.offset;
      const end = node.position?.end.offset;
      const marker =
        start === undefined || end === undefined
          ? ""
          : normalized.slice(start, end);
      const id =
        node.children.length === 1 && node.children[0]?.type === "image"
          ? mediaMarkerId(marker)
          : undefined;
      if (id) {
        flush();
        parts.push({ type: "media", source: marker, id });
      } else if (parseSocialMarker(marker)) {
        flush();
        parts.push({ type: "social", source: marker });
      } else pending.push(node);
    } else if (node.type !== "definition") pending.push(node);
  }
  flush();
  return parts;
}

export function markdownMediaIds(source: string): string[] {
  if (!source.includes("jardim-media:")) return [];
  return [
    ...new Set(
      gardenMarkdownParts(source).flatMap((part) =>
        part.type === "media" ? [part.id] : [],
      ),
    ),
  ];
}

/** Remove only matching top-level fenced blocks, preserving unrelated source bytes. */
export function removeGardenBlocks(
  source: string,
  matches: (value: string) => boolean,
): string {
  const ranges = parser.parse(source).children.flatMap((node) => {
    if (node.type !== "code" || node.lang !== "garden" || !matches(node.value))
      return [];
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    return start === undefined || end === undefined ? [] : [{ start, end }];
  });
  return ranges
    .reverse()
    .reduce(
      (body, range) => body.slice(0, range.start) + body.slice(range.end),
      source,
    );
}

export function hasGardenMarkdown(source: string): boolean {
  return (
    source.includes("garden") &&
    detectionCache.get(
      source,
      () =>
        parser
          .parse(source)
          .children.some(
            (node) => node.type === "code" && node.lang === "garden",
          ),
      () => 1,
    )
  );
}
