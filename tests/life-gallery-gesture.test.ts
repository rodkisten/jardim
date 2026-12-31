import { describe, expect, it } from "vitest";
import { gallerySwipe } from "../apps/web/src/features/life/gallery-gesture";

describe("LIFE gallery gesture", () => {
  it("moves only on intentional horizontal swipes", () => {
    expect(gallerySwipe(-100, 15, 220)).toBe(1);
    expect(gallerySwipe(100, 15, 220)).toBe(-1);
    expect(gallerySwipe(20, 2, 120)).toBe(0);
    expect(gallerySwipe(100, 180, 200)).toBe(0);
    expect(gallerySwipe(100, 10, 900)).toBe(0);
  });
});
