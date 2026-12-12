import { describe, expect, it } from "vitest";
import {
  auditCatechism,
  CATECHISM_PARAGRAPH_COUNT,
} from "./catechism-integrity";

const unit = (number: number) => ({
  ordinal: number - 1,
  reference: `§${number}`,
  body: `${number}. Texto`,
});

describe("Catechism integrity", () => {
  it("recognizes complete canonical coverage", () => {
    const units = Array.from(
      { length: CATECHISM_PARAGRAPH_COUNT },
      (_, index) => unit(index + 1),
    );
    expect(auditCatechism(units)).toEqual({
      expected: 2865,
      present: 2865,
      missing: [],
      duplicates: [],
      complete: true,
    });
  });
  it("reports missing and duplicate paragraphs across documents", () => {
    const result = auditCatechism([unit(1), unit(1), unit(2865)]);
    expect(result.present).toBe(2);
    expect(result.missing).toHaveLength(2863);
    expect(result.duplicates).toEqual([1]);
    expect(result.complete).toBe(false);
  });
});
