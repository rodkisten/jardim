import { describe, it, expect } from "vitest";
import { canonical } from "./cloud-sync-capture";
describe("canonical sync payload", () => {
  it("ignores object key order and undefined properties", () =>
    expect(canonical({ b: 2, a: 1, c: undefined })).toBe(
      canonical({ a: 1, b: 2 }),
    ));
  it("preserves array order", () =>
    expect(canonical([1, 2])).not.toBe(canonical([2, 1])));
});
