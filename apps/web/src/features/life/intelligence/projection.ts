import type { RichDocument } from "@rodkisten/jardim-contracts";
import type { SearchContext, SearchEntry } from "./search-snapshot";
import { canonical } from "../../../utils/cloud-sync-equality";
import { temporalBounds } from "../life-intelligence";
import { memoryDate } from "../life-timeline";
import { fingerprint, type Evidence } from "./foundation";

type Fragment = Pick<Evidence, "source" | "path" | "offset" | "text">;
const blockTypes = new Set([
  "paragraph",
  "heading",
  "codeBlock",
  "listItem",
  "taskItem",
  "blockquote",
  "tableCell",
  "tableHeader",
]);

function nodeRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function fragments(source: Fragment["source"], path: string, text: string) {
  const result: Fragment[] = [];
  let offset = 0;
  while (offset < text.length) {
    let end = Math.min(text.length, offset + 800);
    if (end < text.length) {
      const boundary = text.lastIndexOf(" ", end - 1);
      if (boundary > offset + 400) end = boundary + 1;
      const code = text.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff) end--;
    }
    const part = text.slice(offset, end);
    if (part.trim()) result.push({ source, path, offset, text: part });
    offset = end;
  }
  return result;
}

// Only text nodes and hard breaks: never attrs, links, URLs, media IDs or marks.
export function documentFragments(document?: RichDocument | null): Fragment[] {
  const result: Fragment[] = [];
  const stack = [{ value: document as unknown, path: "doc", depth: 0 }];
  let visited = 0;
  while (stack.length && visited++ < 20000) {
    const item = stack.pop()!;
    const node = nodeRecord(item.value);
    if (!node || item.depth > 40 || item.path.length > 200) continue;
    if (node.type === "text" && typeof node.text === "string") {
      result.push(...fragments("document", item.path, node.text));
      continue;
    }
    const children = Array.isArray(node.content) ? node.content : [];
    if (blockTypes.has(String(node.type)) && children.every(isInline)) {
      result.push(...fragments("document", item.path, inlineText(children)));
      continue;
    }
    const count = Math.min(children.length, 20000 - visited - stack.length);
    for (let index = count - 1; index >= 0; index--) {
      stack.push({
        value: children[index],
        path: item.path + "." + index,
        depth: item.depth + 1,
      });
    }
  }
  return result;
}

function isInline(value: unknown) {
  const type = nodeRecord(value)?.type;
  return type === "text" || type === "hardBreak";
}

function inlineText(children: unknown[]) {
  return children
    .map((value) => {
      const node = nodeRecord(value);
      if (node?.type === "hardBreak") return "\n";
      return typeof node?.text === "string" ? node.text : "";
    })
    .join("");
}

export function projectEntry(
  entry: SearchEntry,
  contexts: ReadonlyMap<string, SearchContext>,
) {
  const document = documentFragments(entry.document);
  const context = [...new Set(entry.contextIds ?? [])].sort().flatMap((id) => {
    const linked = contexts.get(id);
    return linked ? fragments("context", id, linked.name) : [];
  });
  const parts = [
    ...fragments("title", "title", entry.title),
    ...fragments("original", "original", entry.original),
    ...(document.length || entry.document
      ? document
      : fragments("narrative", "narrative", entry.narrative)),
    ...context,
    ...fragments("date", "value", entry.temporal.value),
    ...fragments("date", "end", entry.temporal.end),
    ...fragments("date", "label", memoryDate(entry.temporal)),
  ];
  const bounds = temporalBounds(entry.temporal);
  const signature = canonical({
    id: entry.id,
    temporal: entry.temporal,
    kind: entry.kind,
    parts,
  });
  return {
    id: entry.id,
    signature,
    fingerprint: fingerprint(signature),
    bounds,
    parts,
  };
}

export type Projection = ReturnType<typeof projectEntry>;
