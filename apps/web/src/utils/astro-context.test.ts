import { describe, expect, it } from "vitest";
import { transitAspects } from "./astro-context";
describe("transit aspects", () => {
  it("handles zodiac wraparound and direction", () => {
    expect(
      transitAspects(
        [{ name: "Sol", longitude: 359 }],
        [{ name: "Lua", longitude: 1 }],
      ),
    ).toEqual([
      { transit: "Lua", natal: "Sol", aspect: "Conjunção", deviation: 2 },
    ]);
  });
  it("recognizes opposition and excludes distant angles", () => {
    expect(
      transitAspects(
        [{ name: "Sol", longitude: 0 }],
        [{ name: "Marte", longitude: 180 }],
      )[0]?.aspect,
    ).toBe("Oposição");
    expect(
      transitAspects(
        [{ name: "Sol", longitude: 0 }],
        [{ name: "Marte", longitude: 40 }],
      ),
    ).toEqual([]);
  });
  it("includes same-planet returns", () => {
    expect(
      transitAspects(
        [{ name: "Sol", longitude: 20 }],
        [{ name: "Sol", longitude: 20 }],
      )[0]?.deviation,
    ).toBe(0);
  });
});
