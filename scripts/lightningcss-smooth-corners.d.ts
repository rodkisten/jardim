export interface SmoothCornersOptions {
  auto?: boolean;
  autoMinSize?: number;
  scale?: number;
  rootFontSize?: number;
  vars?: Record<string, string>;
}
export default function smoothCorners(
  css: string,
  options?: SmoothCornersOptions,
): string;
export function compileSmoothCorners(
  css: string,
  options?: SmoothCornersOptions,
  filename?: string,
): string;
