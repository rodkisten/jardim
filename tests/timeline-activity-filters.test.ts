import { describe, expect, it } from "vitest";
import {
  parseTimelineSources,
  parseTimelineSearch,
} from "../apps/web/src/utils/timeline-context";

describe("timeline activity sources", () => {
  it("accepts Google and YouTube together", () => {
    expect(parseTimelineSearch({ source: "google,youtube" }).source).toBe(
      "google,youtube",
    );
  });

  it("deduplicates and rejects unknown sources", () => {
    expect(
      parseTimelineSources("google,youtube,google,unknown,__proto__"),
    ).toEqual(["google", "youtube"]);
  });

  it("defaults to all sources for invalid input", () => {
    expect(parseTimelineSearch({ source: "unknown" }).source).toBeUndefined();
    expect(parseTimelineSources(["google"])).toEqual([]);
  });
});
