export type SelectionSlice = { unitId: number; start: number; end: number };
export type SelectionAnchor = { left: number; top: number };
export type SelectionSnapshot = {
  slices: SelectionSlice[];
  quote: string;
  anchor: SelectionAnchor;
};

/** Use DOM text offsets, not visual lines: wrapping must never change persisted anchors. */
export function sourceOffsets(source: string, prefix: string, quote: string) {
  const start = prefix.length;
  const end = start + quote.length;
  return quote.trim() &&
    source.slice(0, start) === prefix &&
    source.slice(start, end) === quote
    ? { start, end }
    : null;
}

export function selectionAnchor(
  rect: { left: number; right: number; top: number; bottom: number },
  viewport: { left: number; top: number; width: number; height: number },
  menuWidth: number,
  menuHeight = 52,
): SelectionAnchor {
  const left = Math.max(
    viewport.left + 8,
    Math.min(
      (rect.left + rect.right - menuWidth) / 2,
      viewport.left + viewport.width - menuWidth - 8,
    ),
  );
  const below = rect.bottom + 12;
  const bottom = viewport.top + viewport.height - 16;
  const top =
    below + menuHeight <= bottom
      ? below
      : Math.max(
          viewport.top + 8,
          Math.min(rect.top - menuHeight - 12, bottom - menuHeight),
        );
  return { left, top };
}

export function captureReaderSelection(
  reader: HTMLElement,
  selection: Selection,
  sources: ReadonlyMap<number, string>,
): SelectionSnapshot | null {
  if (!selection.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  const rootFor = (node: Node) =>
    (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(
      "[data-annotation-unit]",
    );
  const first = rootFor(range.startContainer);
  const last = rootFor(range.endContainer);
  if (!first || !last || !reader.contains(first) || !reader.contains(last))
    return null;
  const roots = Array.from(
    reader.querySelectorAll<HTMLElement>("[data-annotation-unit]"),
  );
  const from = roots.indexOf(first);
  const to = roots.indexOf(last);
  if (from < 0 || to < from || to - from > 20) return null;
  const slices: SelectionSlice[] = [];
  const quotes: string[] = [];
  for (const element of roots.slice(from, to + 1)) {
    const unitId = Number(element.dataset.annotationUnit);
    const source = sources.get(unitId);
    if (source === undefined) return null;
    const selected = document.createRange();
    selected.selectNodeContents(element);
    if (element === first)
      selected.setStart(range.startContainer, range.startOffset);
    if (element === last) selected.setEnd(range.endContainer, range.endOffset);
    const prefix = selected.cloneRange();
    prefix.selectNodeContents(element);
    prefix.setEnd(selected.startContainer, selected.startOffset);
    const quote = selected.toString();
    if (!quote.trim()) continue;
    const offsets = sourceOffsets(source, prefix.toString(), quote);
    if (!offsets) return null;
    slices.push({ unitId, ...offsets });
    quotes.push(quote);
  }
  if (!slices.length) return null;
  const viewport = {
    left: window.visualViewport?.offsetLeft ?? 0,
    top: window.visualViewport?.offsetTop ?? 0,
    width: window.visualViewport?.width ?? window.innerWidth,
    height: window.visualViewport?.height ?? window.innerHeight,
  };
  const rectangles = Array.from(range.getClientRects()).filter(
    (rect) =>
      rect.height > 0 &&
      rect.width > 0 &&
      rect.bottom > viewport.top &&
      rect.top < viewport.top + viewport.height,
  );
  const rect = rectangles.at(-1) ?? range.getBoundingClientRect();
  return {
    slices,
    quote: quotes.join("\n\n"),
    anchor: selectionAnchor(rect, viewport, Math.min(320, viewport.width - 16)),
  };
}
