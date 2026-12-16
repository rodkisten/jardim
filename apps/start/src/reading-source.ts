import type { ReadingSource } from "../../web/src/features/faith/components/scriptorium-source-context"
import { getReadingUnits, getReadingStats } from "./server/reading-functions"

export const startReadingSource: ReadingSource = {
  units: (edition, after, signal) =>
    getReadingUnits({ data: { edition, after }, signal }),
  stats: (edition, signal) => getReadingStats({ data: { edition }, signal }),
}
