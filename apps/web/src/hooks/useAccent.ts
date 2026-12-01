import { useSyncExternalStore } from 'react';

export const defaultAccent = '#f6d45e';
const key = 'jardim.accent';
const listeners = new Set<() => void>();
export function validAccent(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}
export function contrastInk(color: string) {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const linear = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const luminance = linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  return luminance > 0.179 ? '#000000' : '#ffffff';
}
function read() {
  try {
    const value = localStorage.getItem(key);
    return validAccent(value) ? value : defaultAccent;
  } catch {
    return defaultAccent;
  }
}
let accent = read();
function apply() {
  const style = document.documentElement.style;
  style.setProperty('--jardim-brand', accent);
  style.setProperty('--jardim-brand-ink', contrastInk(accent));
  listeners.forEach((fn) => fn());
}
export function initializeAccent() {
  apply();
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) {
      accent = read();
      apply();
    }
  });
}
export function setAccent(value: string) {
  if (!validAccent(value)) return;
  accent = value.toLowerCase();
  try {
    localStorage.setItem(key, accent);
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
  return { accent: useSyncExternalStore(subscribe, () => accent), setAccent };
}
