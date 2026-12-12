import Dexie, { type EntityTable } from "dexie";
export type ReaderPreferences = {
  font: "editorial" | "sans" | "literary" | "mono";
  size: number;
  leading: number;
  layout?: "verses" | "continuous";
  navigation?: "chapter" | "infinite";
  paper: "system" | "graphite" | "sepia" | "ivory" | "oled";
};
export const readerDefaults: ReaderPreferences = {
  font: "editorial",
  size: 19,
  leading: 1.7,
  paper: "system",
  layout: "verses",
  navigation: "chapter",
};
export function normalizeReader(
  value: Partial<ReaderPreferences> = {},
): ReaderPreferences {
  return {
    font: ["editorial", "sans", "literary", "mono"].includes(value.font ?? "")
      ? value.font!
      : readerDefaults.font,
    size:
      typeof value.size === "number" && Number.isFinite(value.size)
        ? Math.min(30, Math.max(14, Math.round(value.size)))
        : readerDefaults.size,
    leading:
      typeof value.leading === "number" && Number.isFinite(value.leading)
        ? Math.min(2.4, Math.max(1.2, Math.round(value.leading * 10) / 10))
        : readerDefaults.leading,
    layout: value.layout === "continuous" ? "continuous" : "verses",
    navigation: value.navigation === "infinite" ? "infinite" : "chapter",
    paper: ["system", "graphite", "sepia", "ivory", "oled"].includes(
      value.paper ?? "",
    )
      ? value.paper!
      : readerDefaults.paper,
  };
}
export const readerDb = new Dexie("jardim-reader") as Dexie & {
  positions: EntityTable<{ id: string; path: string; label: string }, "id">;
  preferences: EntityTable<ReaderPreferences & { id: string }, "id">;
};
readerDb.version(1).stores({ preferences: "id" });

readerDb.version(2).stores({ preferences: "id", positions: "id" });
