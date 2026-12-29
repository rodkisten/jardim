import { describe, expect, it } from "vitest";
import { temporalSchema } from "../apps/web/src/features/life/temporal";

describe("LIFE temporal", () => {
  it("accepts unknown dates", () => {
    expect(
      temporalSchema.safeParse({
        precision: "unknown",
        value: "",
        end: "",
        approximate: false,
      }).success,
    ).toBe(true);
  });
  it("rejects impossible days", () => {
    expect(
      temporalSchema.safeParse({
        precision: "day",
        value: "2020-02-30",
        end: "",
        approximate: false,
      }).success,
    ).toBe(false);
  });
  it("rejects reversed ranges", () => {
    expect(
      temporalSchema.safeParse({
        precision: "range",
        value: "2020-02-02",
        end: "2020-02-01",
        approximate: true,
      }).success,
    ).toBe(false);
  });
});
