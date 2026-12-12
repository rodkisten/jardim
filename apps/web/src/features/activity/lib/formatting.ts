import { formatDisplayDate } from "../../../utils/display-date";
import type { Source } from "./types";
export const labels: Record<Source, string> = {
  google_my_activity: "Google My Activity",
  youtube_history: "YouTube",
  imdb: "IMDb",
  netflix: "Netflix",
};
export const dateTime = (value: string) => formatDisplayDate(value);
export const formatNumber = (value: number) =>
  new Intl.NumberFormat("pt-BR").format(value);
export function activityTrend(
  rows: { day: string; count: number }[],
  today = new Date(),
) {
  const counts = new Map(rows.map((row) => [row.day, row.count]));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const day = date.toISOString().slice(0, 10);
    return { day, count: counts.get(day) ?? 0 };
  });
}
