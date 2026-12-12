import { test, expect } from "vitest";
import { readingDecision } from "./cloud-sync-readings";
test("immutable readings preserve divergent and locally removed records", () => {
  expect(readingDecision(undefined, { text: "a" }, undefined)).toBe("insert");
  expect(readingDecision(undefined, { text: "a" }, { revision: "1" })).toBe(
    "preserve",
  );
  expect(readingDecision({ text: "b" }, { text: "a" }, undefined)).toBe(
    "preserve",
  );
  expect(readingDecision({ text: "a" }, { text: "a" }, undefined)).toBe("same");
});
