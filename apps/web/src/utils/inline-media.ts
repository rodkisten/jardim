export function inlineMediaIds(document: unknown): Set<string> {
  const ids = new Set<string>();
  function visit(value: unknown, depth: number) {
    if (depth > 20 || !value || typeof value !== "object") return;
    const node = value as {
      type?: string;
      attrs?: { id?: unknown };
      content?: unknown[];
    };
    if (node.type === "jardimMedia" && typeof node.attrs?.id === "string")
      ids.add(node.attrs.id);
    if (Array.isArray(node.content))
      node.content.forEach((child) => visit(child, depth + 1));
  }
  visit(document, 0);
  return ids;
}
