import { describe, expect, it } from "vitest";
import {
  culturalMarker,
  parseSocialMarker,
  serializeSocialMarker,
} from "./social-marker";

describe("social marker", () => {
  const href = "https://github.com/vercel-labs/ui?value=a%7Cb";
  it.each(["link", "card", "embed"] as const)("round trips %s", (mode) => {
    expect(parseSocialMarker(serializeSocialMarker(href, mode))).toEqual({
      href,
      mode,
    });
  });
  it("reads legacy markers", () => {
    expect(parseSocialMarker(culturalMarker(href))).toEqual({
      href,
      mode: "embed",
    });
  });
  it("rejects unsafe and malformed URLs", () => {
    expect(
      parseSocialMarker(culturalMarker("javascript:alert(1)")),
    ).toBeUndefined();
    expect(
      parseSocialMarker(culturalMarker("https://user:pass@example.com")),
    ).toBeUndefined();
    expect(parseSocialMarker("![Embed](jardim-embed:%ZZ)")).toBeUndefined();
  });
});
