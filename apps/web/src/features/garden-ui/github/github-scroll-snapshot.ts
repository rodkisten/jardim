export interface ScrollPosition {
  top: number;
  left: number;
}

export interface ScrollSnapshot {
  element: HTMLElement;
  position: ScrollPosition;
}

export function clampScrollPosition(value: number, maximum: number): number {
  if (!Number.isFinite(value)) return 0;
  if (!Number.isFinite(maximum)) return 0;

  return Math.max(0, Math.min(value, maximum));
}

export function captureScrollAncestors(element: HTMLElement): ScrollSnapshot[] {
  const snapshots: ScrollSnapshot[] = [];
  let current = element.parentElement;

  while (current) {
    const style = getComputedStyle(current);

    const scrollable =
      /(auto|scroll|overlay)/.test(style.overflowY) ||
      /(auto|scroll|overlay)/.test(style.overflowX);

    if (scrollable) {
      snapshots.push({
        element: current,
        position: {
          top: current.scrollTop,
          left: current.scrollLeft,
        },
      });
    }

    current = current.parentElement;
  }

  const documentScroller = document.scrollingElement;

  if (
    documentScroller instanceof HTMLElement &&
    !snapshots.some(({ element }) => element === documentScroller)
  ) {
    snapshots.push({
      element: documentScroller,
      position: {
        top: documentScroller.scrollTop,
        left: documentScroller.scrollLeft,
      },
    });
  }

  return snapshots;
}

export function restoreScrollAncestors(snapshots: ScrollSnapshot[]): void {
  for (const { element, position } of snapshots) {
    if (!element.isConnected) continue;

    element.scrollTo({
      top: clampScrollPosition(
        position.top,
        element.scrollHeight - element.clientHeight,
      ),
      left: position.left,
      behavior: "instant",
    });
  }
}
