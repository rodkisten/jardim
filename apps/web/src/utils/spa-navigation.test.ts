import { describe, it, expect } from "vitest";
import { legacyRoute } from "./spa-navigation";
describe("legacy SPA navigation", () => {
  it("preserves search", () =>
    expect(legacyRoute("/", "#/settings?section=privacy")).toBe(
      "/settings?section=privacy",
    ));
  it("preserves anchors", () =>
    expect(legacyRoute("/", "#heading")).toBeUndefined());
  it("rejects external destinations", () =>
    expect(legacyRoute("/", "#//example.org")).toBeUndefined());
  it("does not replace existing paths", () =>
    expect(legacyRoute("/astro", "#/faith")).toBeUndefined());
});
