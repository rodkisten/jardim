import { useSyncExternalStore } from "react";

type PierreThemeType = "dark" | "light";

function getSnapshot(): PierreThemeType {
  if (typeof document === "undefined") {
    return "dark";
  }

  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function getServerSnapshot(): PierreThemeType {
  return "dark";
}

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  return () => observer.disconnect();
}

export function usePierreTheme() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
