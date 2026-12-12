export type TimelineRect = { top: number; bottom: number };
export function isTimelineVisible(
  rect: TimelineRect,
  viewportHeight: number,
  inset = 96,
) {
  return rect.bottom > inset && rect.top < viewportHeight;
}
export function anchorCorrection(currentTop: number, savedTop: number) {
  const delta = currentTop - savedTop;
  return Number.isFinite(delta) && Math.abs(delta) > 1 ? delta : 0;
}
