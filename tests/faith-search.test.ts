import { describe, expect, it } from "vitest";
import { validateFaithSearch } from "../apps/web/src/react/routes/faith-search";

describe("faith search", () => {
  it.each(["library", "scripture"])("preserves deep links for %s", (view) => {
    expect(
      validateFaithSearch({ view, work: "edition-42", date: "2026-12-12" }),
    ).toMatchObject({ view, work: "edition-42", date: "2026-12-12" });
  });
  it.each(["home", "formation", "readings", undefined])(
    "drops stale work for %s",
    (view) => {
      expect(
        validateFaithSearch({ view, work: "edition-42" }).work,
      ).toBeUndefined();
    },
  );
  it.each(["", "   ", 42, {}, null])("rejects invalid work %s", (work) => {
    expect(validateFaithSearch({ view: "library", work }).work).toBeUndefined();
  });
  it("bounds work length", () => {
    expect(
      validateFaithSearch({ view: "library", work: "a".repeat(200) }).work,
    ).toHaveLength(128);
  });
  it("preserves valid reading indices", () => {
    expect(validateFaithSearch({ reading: 0 }).reading).toBe(0);
    expect(validateFaithSearch({ reading: -1 }).reading).toBeUndefined();
    expect(validateFaithSearch({ reading: 1.5 }).reading).toBeUndefined();
  });
});
