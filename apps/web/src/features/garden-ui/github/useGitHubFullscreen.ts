import { useCallback, useLayoutEffect, useRef, useState } from "react";

import {
  captureScrollAncestors,
  restoreScrollAncestors,
  type ScrollSnapshot,
} from "./github-scroll-snapshot";

interface FullscreenSnapshot {
  scroll: ScrollSnapshot[];
  focus: HTMLElement | null;
}

export function useGitHubFullscreen() {
  const rootRef = useRef<HTMLElement>(null);

  const snapshotRef = useRef<FullscreenSnapshot | null>(null);

  const [expanded, setExpanded] = useState(false);

  const closeFullscreen = useCallback(() => {
    setExpanded(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (expanded) {
      closeFullscreen();
      return;
    }

    const root = rootRef.current;

    if (!root) return;

    snapshotRef.current = {
      scroll: captureScrollAncestors(root),
      focus:
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null,
    };

    setExpanded(true);
  }, [expanded, closeFullscreen]);

  useLayoutEffect(() => {
    if (expanded) return;

    const snapshot = snapshotRef.current;

    if (!snapshot) return;

    restoreScrollAncestors(snapshot.scroll);

    const frame = requestAnimationFrame(() => {
      if (snapshot.focus?.isConnected) {
        snapshot.focus.focus({ preventScroll: true });
      }

      restoreScrollAncestors(snapshot.scroll);

      snapshotRef.current = null;
    });

    return () => cancelAnimationFrame(frame);
  }, [expanded]);

  return {
    rootRef,
    expanded,
    closeFullscreen,
    toggleFullscreen,
  };
}
