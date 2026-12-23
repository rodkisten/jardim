import { useLayoutEffect, useRef, type RefObject } from "react";

import type { CodeViewHandle } from "@pierre/diffs/react";

type Handle = CodeViewHandle<undefined, undefined>;

type Anchor = NonNullable<ReturnType<Handle["captureScrollAnchor"]>>;

export function usePierreFullscreenContinuity(
  viewerRef: RefObject<Handle | null>,
  expanded: boolean,
  navigationKey: string,
) {
  const previous = useRef({
    expanded,
    navigationKey,
  });

  const anchorRef = useRef<Anchor | undefined>(undefined);

  useLayoutEffect(() => {
    const viewer = viewerRef.current;
    const last = previous.current;

    const sameContent = last.navigationKey === navigationKey;

    const layoutChanged = last.expanded !== expanded;

    previous.current = {
      expanded,
      navigationKey,
    };

    let frame: number | undefined;

    if (sameContent && layoutChanged && viewer) {
      const anchor = anchorRef.current;

      if (anchor) {
        frame = requestAnimationFrame(() => {
          viewer.scrollToAnchor(anchor, "instant");
        });
      }
    }

    anchorRef.current = undefined;

    return () => {
      if (frame !== undefined) {
        cancelAnimationFrame(frame);
      }

      anchorRef.current = viewer?.captureScrollAnchor();
    };
  }, [viewerRef, expanded, navigationKey]);
}
