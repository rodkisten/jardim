import { parseGardenBlock, type GardenBlock } from "./schema";

/** Preserve identity and validate the complete widget before committing an inline edit. */
export function updateGardenInlineField(
  block: GardenBlock,
  path: string,
  value: unknown,
): string | null {
  const draft = structuredClone(block);
  if (path === "$tableColumns") {
    if (draft.type !== "table" || !value || typeof value !== "object")
      return null;
    const fields = value as { columns: string[]; rows: string[][] };
    draft.columns = fields.columns;
    draft.rows = fields.rows;
    const next = JSON.stringify(draft, null, 2);
    return parseGardenBlock(next).ok ? next : null;
  }
  const keys = path.split(".");
  if (
    keys.some(
      (key) =>
        !key ||
        [
          "__proto__",
          "constructor",
          "prototype",
          "id",
          "type",
          "version",
        ].includes(key),
    )
  )
    return null;
  let target: unknown = draft;
  for (const key of keys.slice(0, -1)) {
    if (!target || typeof target !== "object" || !Object.hasOwn(target, key))
      return null;
    target = (target as Record<string, unknown>)[key];
  }
  const last = keys.at(-1);
  if (!last || !target || typeof target !== "object") return null;
  (target as Record<string, unknown>)[last] = value;
  const next = JSON.stringify(draft, null, 2);
  return parseGardenBlock(next).ok ? next : null;
}
