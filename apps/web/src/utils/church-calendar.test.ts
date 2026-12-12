import { describe, expect, it } from "vitest";
import { easterSunday, movableDates } from "./church-calendar";

describe("church calendar", () => {
  it("calculates Gregorian Easter", () => {
    expect(easterSunday(2026).toISOString().slice(0, 10)).toBe("2026-04-05");
    expect(easterSunday(2027).toISOString().slice(0, 10)).toBe("2027-03-28");
  });
  it("calculates movable celebrations", () => {
    expect(movableDates(2026)).toContainEqual(["06-04", "Corpus Christi"]);
    expect(movableDates(2026)).toContainEqual([
      "11-29",
      "Primeiro Domingo do Advento",
    ]);
  });
});
