import {
  missalSectionIds,
  type MissalSection,
} from "../../features/faith/lib/missal";

export function validateFaithSearch(search: Record<string, unknown>): {
  view?: string;
  date?: string;
  reading?: number;
  work?: string;
  ordinal?: number;
  missalSection?: MissalSection;
  missalMode?: "study" | "mass";
  missalPrayer?: string;
} {
  const view = typeof search.view === "string" ? search.view : undefined;
  return {
    view,
    ordinal:
      view === "library" &&
      typeof search.ordinal === "number" &&
      Number.isSafeInteger(search.ordinal) &&
      search.ordinal >= 0
        ? search.ordinal
        : undefined,
    missalSection:
      view === "missal" &&
      missalSectionIds.some((section) => section === search.missalSection)
        ? (search.missalSection as MissalSection)
        : undefined,
    missalPrayer:
      view === "missal" && typeof search.missalPrayer === "string"
        ? search.missalPrayer.slice(0, 120) || undefined
        : undefined,
    missalMode:
      view === "missal" &&
      (search.missalMode === "study" || search.missalMode === "mass")
        ? search.missalMode
        : undefined,
    date: typeof search.date === "string" ? search.date : undefined,
    work:
      (view === "library" || view === "scripture") &&
      typeof search.work === "string"
        ? search.work.trim().slice(0, 128) || undefined
        : undefined,
    reading:
      typeof search.reading === "number" &&
      Number.isInteger(search.reading) &&
      search.reading >= 0
        ? search.reading
        : undefined,
  };
}
