import { describe, expect, it } from "vitest";
import { formatDisplayDate } from "../apps/web/src/utils/display-date";

describe("display dates", () => {
  const value = "2026-12-08T21:45:00Z";
  const now = Date.parse(value);
  it("formats recent timestamps", () => {
    expect(formatDisplayDate(value, { now })).toBe("Agora");
    expect(formatDisplayDate(value, { now: now + 300000 })).toBe("Há 5 min");
    expect(formatDisplayDate(value, { now: now + 82800000 })).toBe("Há 23h");
  });
  it("switches at exactly 24 hours", () => {
    expect(
      formatDisplayDate(value, { now: now + 86400000, timeZone: "UTC" }),
    ).toBe("08/12/26 às 21h45");
  });
  it("preserves absolute future dates and handles invalid input", () => {
    expect(formatDisplayDate(value, { now: now - 1, timeZone: "UTC" })).toBe(
      "08/12/26 às 21h45",
    );
    expect(formatDisplayDate("invalid")).toBe("Data indisponível");
  });
});
