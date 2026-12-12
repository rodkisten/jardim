import { describe, expect, it } from "vitest";
import {
  anchorCorrection,
  isTimelineVisible,
} from "../apps/web/src/utils/timeline-anchor";

describe("timeline anchor geometry", () => {
  it("excludes cards behind the header and below the viewport", () => {
    expect(isTimelineVisible({ top: 0, bottom: 96 }, 800)).toBe(false);
    expect(isTimelineVisible({ top: 800, bottom: 900 }, 800)).toBe(false);
    expect(isTimelineVisible({ top: 20, bottom: 120 }, 800)).toBe(true);
  });
  it("corrects displacement in either direction", () => {
    expect(anchorCorrection(240, 100)).toBe(140);
    expect(anchorCorrection(40, 100)).toBe(-60);
  });
  it("ignores subpixel noise and invalid coordinates", () => {
    expect(anchorCorrection(100.5, 100)).toBe(0);
    expect(anchorCorrection(NaN, 100)).toBe(0);
    expect(anchorCorrection(Infinity, 100)).toBe(0);
  });
});
