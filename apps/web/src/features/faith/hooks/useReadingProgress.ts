import { useState } from "react";

export function useReadingProgress(section: string) {
  const key = "jardim:faith:read:" + section;
  const [read, setRead] = useState<string[]>(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(value)
        ? value.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  });
  function toggle(id: string) {
    const next = read.includes(id)
      ? read.filter((item) => item !== id)
      : [...read, id];
    setRead(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Reading remains available when browser storage is restricted.
    }
  }
  return { read, toggle };
}
