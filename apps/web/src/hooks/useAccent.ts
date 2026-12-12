import { useSyncExternalStore } from "react";

export const defaultAccent = "#f6d45e";

const STORAGE_KEY = "jardim.accent";
const HEX_REGEX = /^#[0-9a-f]{6}$/i;
const listeners = new Set<() => void>();

export function validAccent(value: unknown): value is string {
  return typeof value === "string" && HEX_REGEX.test(value);
}

export function contrastInk(color: string): "#171717" | "#ffffff" {
  const [r, g, b] = [1, 3, 5].map(
    (i) => Number.parseInt(color.slice(i, i + 2), 16) / 255,
  );
  const toLinear = (v: number) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.179 ? "#171717" : "#ffffff";
}

function read(): string {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return validAccent(value) ? value.toLowerCase() : defaultAccent;
  } catch {
    return defaultAccent;
  }
}

let accent = read();
let initialized = false;

function apply() {
  const { style } = document.documentElement;

  if (accent === defaultAccent) {
    style.removeProperty("--jardim-brand");
    style.removeProperty("--jardim-brand-ink");
  } else {
    style.setProperty("--jardim-brand", accent);
    style.setProperty("--jardim-brand-ink", contrastInk(accent));
  }

  listeners.forEach((fn) => fn());
}

export function initializeAccent() {
  apply();
  if (initialized) return;
  initialized = true;

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    const next = read();
    if (next !== accent) {
      accent = next;
      apply();
    }
  });
}

export function setAccent(value: string) {
  if (!validAccent(value)) return;
  const normalized = value.toLowerCase();
  if (normalized === accent) return;

  accent = normalized;
  try {
    if (accent === defaultAccent) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, accent);
    }
  } catch {
    /* Session only. */
  }
  apply();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useAccent() {
  return {
    accent: useSyncExternalStore(subscribe, () => accent),
    setAccent,
  };
}
