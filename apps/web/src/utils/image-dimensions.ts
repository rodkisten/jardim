import Dexie, { type EntityTable } from "dexie";
export type ImageDimensions = { id: string; width: number; height: number };
const dimensions = new Dexie("jardim-image-dimensions") as Dexie & {
  images: EntityTable<ImageDimensions, "id">;
};
dimensions.version(1).stores({ images: "id" });
export async function readImageDimensions(id: string) {
  try {
    const value = await dimensions.images.get(id);
    return value &&
      Number.isFinite(value.width) &&
      Number.isFinite(value.height) &&
      value.width > 0 &&
      value.height > 0
      ? value
      : undefined;
  } catch {
    return undefined;
  }
}
export async function rememberImageDimensions(
  id: string,
  width: number,
  height: number,
) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  )
    return;
  try {
    await dimensions.images.put({ id, width, height });
  } catch {
    /* Cache failure must not prevent image display. */
  }
}
