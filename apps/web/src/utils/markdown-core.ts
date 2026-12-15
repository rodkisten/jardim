import { parseSocialMarker } from "./social-marker";
import { mediaMarkerId } from "./markdown-media";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import remarkRehype from "remark-rehype";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import { visit } from "unist-util-visit";

export const parser = unified().use(remarkParse).use(remarkGfm).use(remarkFrontmatter);
export const html = parser()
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

export type GardenMarkdownPart =
  | { type: "html"; html: string }
  | { type: "social"; source: string }
  | { type: "media"; source: string; id: string }
  | { type: "garden"; source: string }
  | { type: "mermaid"; source: string }
  | { type: "code"; source: string; language: string };

export function computeGardenParts(source: string): GardenMarkdownPart[] {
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

