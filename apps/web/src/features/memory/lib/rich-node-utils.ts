export type Node = {
  type?: unknown;
  text?: unknown;
  attrs?: unknown;
  marks?: unknown;
  content?: unknown;
};
export const nodes = (value: unknown): Node[] =>
  Array.isArray(value)
    ? value
        .filter(
          (item): item is Node =>
            !!item && typeof item === "object" && !Array.isArray(item),
        )
        .slice(0, 500)
    : [];
export const attrs = (node: Node): Record<string, unknown> =>
  node.attrs && typeof node.attrs === "object" && !Array.isArray(node.attrs)
    ? (node.attrs as Record<string, unknown>)
    : {};
export function safeLink(value: unknown) {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    if (["https:", "http:", "mailto:"].includes(url.protocol)) return url.href;
  } catch {
    /* Optional operation failed; retain the existing local state. */
  }
}
