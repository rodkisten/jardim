import { describe, it, expect } from "vitest";
import { constellation } from "../apps/web/src/utils/constellation";
import type { Memory } from "@rodkisten/jardim-contracts";
const row = (id: string, tags: string[]) =>
  ({ id, tags, title: "", body: "" }) as Memory;
describe("memory constellation", () => {
  it("counts shared memories once and retains focus", () => {
    const graph = constellation(
      [
        row("1", ["vida", "fé", "vida"]),
        row("2", ["vida", "fé"]),
        row("3", ["vida"]),
      ],
      "fé",
    );
    expect(graph.nodes[0]).toEqual({ tag: "fé", count: 2 });
    expect(graph.edges).toEqual([{ a: "fé", b: "vida", count: 2 }]);
  });
  it("bounds nodes without losing the selected theme", () => {
    const graph = constellation(
      Array.from({ length: 30 }, (_, i) => row(String(i), ["tag" + i])),
      "tag29",
    );
    expect(graph.nodes.length).toBeLessThanOrEqual(12);
    expect(graph.nodes[0].tag).toBe("tag29");
    expect(graph.totalTags).toBe(30);
  });
});
