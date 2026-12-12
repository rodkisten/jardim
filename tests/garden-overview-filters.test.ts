import { describe, expect, it } from "vitest";
import {
  filterTests,
  filterLogs,
} from "../apps/web/src/features/garden-ui/overview/filters";
describe("Overview filters", () => {
  it("filters and sorts without mutating source", () => {
    const rows = [
      { source: "git comit", passed: true, ms: 1 },
      { source: "git status", passed: false, ms: 8 },
      { source: "pnpm", passed: true, ms: 2 },
    ];
    expect(filterTests(rows, "GIT", "all", "slow")).toEqual([rows[1], rows[0]]);
    expect(filterTests(rows, "", "failed", "original")).toEqual([rows[1]]);
    expect(rows[0]?.ms).toBe(1);
  });
  it("combines log level and query", () => {
    const rows = [
      { level: "error", text: "Build failed" },
      { level: "info", text: "Build started" },
    ];
    expect(filterLogs(rows, "BUILD", "error")).toEqual([rows[0]]);
  });
});
