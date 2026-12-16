import { createContext, useContext } from "react";
import { fetchReadingUnits, fetchReadingStats } from "./scriptorium-source";

export type ReadingSource = {
  units: typeof fetchReadingUnits;
  stats: typeof fetchReadingStats;
};
const browserSource: ReadingSource = { units: fetchReadingUnits, stats: fetchReadingStats };
export const ReadingSourceContext = createContext<ReadingSource>(browserSource);
export function useReadingSource() {
  return useContext(ReadingSourceContext);
}
