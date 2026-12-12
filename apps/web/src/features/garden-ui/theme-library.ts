import Dexie, { type EntityTable } from "dexie";
import type { z } from "zod";
import type { themeSchema } from "./GardenMarkdown";
export type Theme = z.infer<typeof themeSchema>;
export type SavedTheme = { name: string; theme: Theme };
export const themeDb = new Dexie("jardim-themes") as Dexie & {
  palettes: EntityTable<SavedTheme, "name">;
};
themeDb.version(1).stores({ palettes: "name" });
function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
}
export function contrastRatio(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
