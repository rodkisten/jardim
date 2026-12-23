import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import type { CodeViewHandle, CodeViewProps } from "@pierre/diffs/react";
import {
  rememberPierreNavigation,
  type PierreNavigationMemory,
} from "./pierre-navigation-memory";

type Handle = CodeViewHandle<undefined, undefined>;

type Props = CodeViewProps<undefined, undefined>;

type ScrollHandler = NonNullable<Props["onScroll"]>;

type SelectionHandler = NonNullable<Props["onSelectedLinesChange"]>;

export function usePierreNavigation(
  viewerRef: RefObject<Handle | null>,
  memory: PierreNavigationMemory,
  navigationKey: string,
) {
  const restoring = useRef(true);

  useLayoutEffect(() => {
    restoring.current = true;

    const saved = memory.get(navigationKey);

    const frame = requestAnimationFrame(() => {
      const viewer = viewerRef.current;

      if (viewer && saved) {
        if (saved.selection !== undefined) {
          viewer.setSelectedLines(saved.selection);
        }

        if (saved.anchor) {
          viewer.scrollToAnchor(saved.anchor, "instant");
        }
      }

      restoring.current = false;
    });

    return () => {
      cancelAnimationFrame(frame);
      restoring.current = true;
    };
  }, [viewerRef, memory, navigationKey]);

  const onScroll = useCallback<ScrollHandler>(() => {
    if (restoring.current) return;

    const anchor = viewerRef.current?.captureScrollAnchor();

    if (anchor) {
      rememberPierreNavigation(memory, navigationKey, { anchor });
    }
  }, [viewerRef, memory, navigationKey]);

  const onSelectedLinesChange = useCallback<SelectionHandler>(
    (selection) => {
      if (restoring.current) return;

      rememberPierreNavigation(memory, navigationKey, {
        selection,
      });
    },
    [memory, navigationKey],
  );

  return { onScroll, onSelectedLinesChange };
}
