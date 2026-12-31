export function gallerySwipe(dx: number, dy: number, duration: number) {
  if (duration > 700 || duration < 0 || Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
