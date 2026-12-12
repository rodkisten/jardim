import { useNavigate, useSearch } from "@tanstack/react-router";
import { dayKey, type MoodEntry } from "../../../utils/mood-db";
export function useMoodCalendar(entries: MoodEntry[]) {
  const { month = dayKey().slice(0, 7), day: selected = "" } = useSearch({
    from: "/mood",
  });
  const navigate = useNavigate({ from: "/mood" });
  const setSelected = (value: string | ((old: string) => string)) =>
    void navigate({
      search: (old) => ({
        ...old,
        day:
          (typeof value === "function" ? value(old.day ?? "") : value) ||
          undefined,
      }),
    });
  const [year, mon] = month.split("-").map(Number);
  const first = new Date(year, mon - 1, 1);
  const count = new Date(year, mon, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const visible = entries.filter((e) =>
    selected ? e.day === selected : e.day.startsWith(month),
  );
  function move(delta: number) {
    void navigate({
      search: (old) => ({
        ...old,
        month: dayKey(new Date(year, mon - 1 + delta, 1)).slice(0, 7),
        day: undefined,
      }),
    });
  }
  return { month, selected, setSelected, first, count, offset, visible, move };
}
