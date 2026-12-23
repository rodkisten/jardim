import type { KeyboardEvent } from "react";

interface HistoryShortcuts {
  back: () => void;
  forward: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
}

export function useGitHubHistoryShortcuts({
  back,
  forward,
  canGoBack,
  canGoForward,
}: HistoryShortcuts) {
  return function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.repeat ||
      !event.altKey ||
      !event.shiftKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }

    const target = event.target;

    if (
      target instanceof Element &&
      target.closest(
        'input, textarea, select, [contenteditable="true"], [role="textbox"]',
      )
    ) {
      return;
    }

    if (event.key === "ArrowLeft" && canGoBack) {
      event.preventDefault();
      event.stopPropagation();
      back();
    }

    if (event.key === "ArrowRight" && canGoForward) {
      event.preventDefault();
      event.stopPropagation();
      forward();
    }
  };
}
