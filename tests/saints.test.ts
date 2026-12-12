import { describe, expect, it } from "vitest";
import { calendarLink } from "../apps/api/src/saints";
import { datesInMonth } from "../apps/api/src/saints-calendar";

it("preserves leap days and year boundaries", () => {
  expect(datesInMonth(2024, 2)).toHaveLength(29);
  expect(datesInMonth(2026, 2)).toHaveLength(28);
  expect(datesInMonth(2026, 12).at(-1)).toBe("2026-12-31");
});

describe("Canção Nova calendar links", () => {
  it("requires the entire selected date", () => {
    expect(
      calendarLink("/santo/exemplo/?sAno=2026&sDia=5&sMes=12", "2026-12-05"),
    ).toContain("/santo/exemplo/");
    expect(
      calendarLink("/santo/exemplo/?sAno=2025&sDia=5&sMes=12", "2026-12-05"),
    ).toBeNull();
    expect(
      calendarLink(
        "https://example.org/santo/exemplo/?sAno=2026&sDia=5&sMes=12",
        "2026-12-05",
      ),
    ).toBeNull();
  });
});
