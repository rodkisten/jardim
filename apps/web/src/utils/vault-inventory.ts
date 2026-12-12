import type { Memory } from "@rodkisten/jardim-contracts";
export function referencedMedia(memories: Memory[]) {
  const ids = new Set<string>();
  function visit(value: unknown, depth = 0) {
    if (depth > 32 || !value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
      return;
    }
    const node = value as Record<string, unknown>;
    if (
      node.type === "jardimMedia" &&
      node.attrs &&
      typeof node.attrs === "object"
    ) {
      const id = (node.attrs as Record<string, unknown>).id;
      if (typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id)) ids.add(id);
    }
    visit(node.content, depth + 1);
  }
  for (const memory of memories) {
    for (const match of memory.body.matchAll(/\[anexo:([a-f0-9-]{36})\]/gi))
      ids.add(match[1]);
    visit(memory.richDocument);
  }
  return ids;
}
export function inventory(
  memories: Memory[],
  attachments: { id: string; blob: Blob }[],
) {
  const refs = referencedMedia(memories),
    available = new Set(attachments.map((a) => a.id));
  return {
    memories: memories.length,
    attachments: attachments.length,
    bytes: attachments.reduce((sum, a) => sum + a.blob.size, 0),
    missing: [...refs].filter((id) => !available.has(id)),
    unreferenced: attachments.filter((a) => !refs.has(a.id)).length,
  };
}
