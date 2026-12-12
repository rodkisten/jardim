import { describe, it, expect } from "vitest";
import { canAdopt } from "./cloud-sync-hydration";
describe("remote reconciliation", () => {
  it("adopts remote-only edits", () =>
    expect(canAdopt({ x: 1 }, { x: 1 }, { x: 2 })).toBe(true));
  it("preserves divergent edits", () =>
    expect(canAdopt({ x: 2 }, { x: 1 }, { x: 3 })).toBe(false));
  it("preserves unknown history", () =>
    expect(canAdopt({ x: 1 }, undefined, { x: 2 })).toBe(false));
  it("accepts equal records", () =>
    expect(canAdopt({ x: 2 }, undefined, { x: 2 })).toBe(true));
});
