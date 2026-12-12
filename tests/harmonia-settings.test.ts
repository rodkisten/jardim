import { expect, it } from "vitest";
import {
  insightSections,
  migrateInsightOrder,
} from "../apps/web/src/hooks/useInsightSettings";

it("inserts Harmonia in an existing custom order without changing other preferences", () => {
  const previous = insightSections.filter((id) => id !== "harmonia").reverse();
  const next = migrateInsightOrder(previous) as string[];
  expect(next).toHaveLength(10);
  expect(next.filter((id) => id !== "harmonia")).toEqual(previous);
  expect(next.indexOf("harmonia")).toBe(next.indexOf("explorer") - 1);
  expect(migrateInsightOrder(next)).toBe(next);
  expect(migrateInsightOrder(["explorer"])).toEqual(["explorer"]);
});
