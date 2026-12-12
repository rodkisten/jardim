/** Assign display radii without changing the calculated ecliptic longitude. */
export function planetRadii(
  positions: readonly { longitude: number }[],
): number[] {
  const radii = [83, 56, 29];
  const placed: { x: number; y: number }[] = [];
  const result: number[] = [];
  for (const p of positions) {
    const angle = (p.longitude * Math.PI) / 180;
    const candidates = radii.map((radius) => ({
      radius,
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle),
    }));
    const score = (c: { x: number; y: number }) =>
      placed.length
        ? Math.min(...placed.map((v) => Math.hypot(v.x - c.x, v.y - c.y)))
        : Infinity;
    const best =
      candidates.find((c) => score(c) >= 26) ??
      candidates.reduce((a, b) => (score(b) > score(a) ? b : a));
    placed.push(best);
    result.push(best.radius);
  }
  return result;
}
