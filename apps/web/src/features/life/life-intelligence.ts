import type { LifeTemporal } from "./temporal";

export function temporalBounds(date: LifeTemporal) {
  if (date.precision === "unknown") return null;
  if (date.precision === "range") {
    return { start: date.value, end: date.end };
  }
  if (date.precision === "year") {
    return { start: date.value + "-01-01", end: date.value + "-12-31" };
  }
  if (date.precision === "month") {
    const next = new Date(date.value + "-01T00:00:00Z");
    next.setUTCMonth(next.getUTCMonth() + 1, 0);
    return { start: date.value + "-01", end: next.toISOString().slice(0, 10) };
  }
  return { start: date.value, end: date.value };
}

export function overlaps(a: LifeTemporal, b: LifeTemporal) {
  const left = temporalBounds(a);
  const right = temporalBounds(b);
  return Boolean(
    left && right && left.start <= right.end && right.start <= left.end,
  );
}
