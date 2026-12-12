import { useState } from "react";

type Preferences = { immersive: boolean; fontSize: number };
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage may be disabled. */
  }
}
export function useReadingPreferences() {
  const key = "scriptorium:preferences:v1";
  const [preferences, setPreferences] = useState<Preferences>(() => {
    const value = read(key) as Partial<Preferences> | null;
    return {
      immersive: value?.immersive === true,
      fontSize:
        typeof value?.fontSize === "number" &&
        value.fontSize >= 14 &&
        value.fontSize <= 26
          ? value.fontSize
          : 16,
    };
  });
  return {
    preferences,
    update: (patch: Partial<Preferences>) => {
      const next = { ...preferences, ...patch };
      setPreferences(next);
      save(key, next);
    },
  };
}
export function useReadingPosition(edition: string) {
  const key = "scriptorium:position:v1:" + edition;
  const [position, setPosition] = useState(() => {
    const value = read(key);
    return typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0
      ? value
      : 0;
  });
  return [
    position,
    (value: number) => {
      setPosition((previous) => {
        if (previous === value) return previous;
        save(key, value);
        return value;
      });
    },
  ] as const;
}
