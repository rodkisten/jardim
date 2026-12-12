import { useSyncExternalStore } from "react";
import { formatDisplayDate } from "../utils/display-date";

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let now = Date.now();

function tick() {
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    now = Date.now();
    timer = setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
      document.removeEventListener("visibilitychange", tick);
    }
  };
}

export function DisplayDate({ value }: { value: string | number | Date }) {
  const current = useSyncExternalStore(
    subscribe,
    () => now,
    () => now,
  );
  return <>{formatDisplayDate(value, { now: current })}</>;
}
