import { describe, it, expect } from "vitest";
import {
  mediaWidth,
  resizeMediaWidth,
  mediaMarker,
  mediaMarkerPlacement,
} from "./markdown-media";
describe("media width", () => {
  it("round trips custom width", () =>
    expect(
      mediaMarkerPlacement(
        mediaMarker("12345678-1234-1234-1234-123456789abc", {
          widthPercent: 63,
        }),
      ).widthPercent,
    ).toBe(63));
  it("clamps gestures", () => {
    expect(resizeMediaWidth(200, -500, 400)).toBe(20);
    expect(resizeMediaWidth(200, 500, 400)).toBe(100);
  });
  it("rejects invalid values", () => {
    expect(mediaWidth("50")).toBeUndefined();
    expect(mediaWidth(NaN)).toBeUndefined();
    expect(mediaWidth(101)).toBeUndefined();
  });
});
