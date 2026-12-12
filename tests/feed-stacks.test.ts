import { describe, expect, it } from "vitest";
import { feedStacks } from "../apps/web/src/utils/feed-stacks";

const row = (id: string, key: string | undefined, minute: number) => ({
  id,
  key,
  time: new Date(Date.UTC(2026, 11, 11, 12, minute)).toISOString(),
});
const group = (rows: ReturnType<typeof row>[]) =>
  feedStacks(
    rows,
    (item) => item.key,
    (item) => item.time,
  ).map((stack) => stack.map((item) => item.id));

describe("feedStacks", () => {
  it("groups repeated identities across intervening entries", () => {
    expect(
      group([
        row("a", "repo", 30),
        row("b", "video", 20),
        row("c", "repo", 10),
      ]),
    ).toEqual([["a", "c"], ["b"]]);
  });
  it("includes exactly thirty minutes but separates longer gaps", () => {
    expect(
      group([row("a", "repo", 61), row("b", "repo", 31), row("c", "repo", 0)]),
    ).toEqual([["a", "b"], ["c"]]);
  });
  it("keeps unkeyed entries separate", () => {
    expect(group([row("a", undefined, 10), row("b", undefined, 9)])).toEqual([
      ["a"],
      ["b"],
    ]);
  });
  it("preserves all loaded records when a group is expanded", () => {
    const rows = Array.from({ length: 40 }, (_, i) =>
      row(String(i), "repo", 60 - i),
    );
    expect(group(rows)).toEqual([rows.map((item) => item.id)]);
  });
  it("handles an empty feed", () => expect(group([])).toEqual([]));
});
