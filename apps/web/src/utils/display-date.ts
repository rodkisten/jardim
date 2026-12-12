type DateValue = string | number | Date;
type DateOptions = {
  mode?: "relative" | "absolute" | "date" | "time";
  now?: number;
  timeZone?: string;
};

/** Format presentation dates only; never use this for storage or calendar keys. */
export function formatDisplayDate(
  value: DateValue,
  options: DateOptions = {},
): string {
  const date = new Date(value instanceof Date ? value.getTime() : value);
  if (!Number.isFinite(date.getTime())) return "Data indisponível";
  const { mode = "relative", now = Date.now(), timeZone } = options;
  const age = now - date.getTime();
  if (mode === "relative" && age >= 0 && age < 86400000) {
    const minutes = Math.floor(age / 60000);
    if (minutes === 0) return "Agora";
    if (minutes < 60) return "Há " + minutes + " min";
    return "Há " + Math.floor(minutes / 60) + "h";
  }
  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  const day = part("day") + "/" + part("month") + "/" + part("year");
  const time = part("hour") + "h" + part("minute");
  return mode === "date" ? day : mode === "time" ? time : day + " às " + time;
}
