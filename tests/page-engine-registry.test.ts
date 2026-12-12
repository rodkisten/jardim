import { describe, expect, it } from "vitest";
import { BlockInstance } from "@rodkisten/jardim-contracts/page-engine";
import { createBlockRegistry } from "../apps/web/src/features/page-engine/registry";
import { pageBlockRegistry } from "../apps/web/src/features/page-engine/builtin-registry";

const block = { id: "test", type: "garden.source", version: 1, props: { source: "{invalid" } };

describe("Block registry", () => {
  it("preserves opaque legacy payloads", () => {
    const result = pageBlockRegistry.resolve(block);
    expect(result.status).toBe("known");
    expect(result.block).toEqual(block);
  });
  it("preserves unknown and future blocks", () => {
    for (const input of [{ ...block, type: "future.widget" }, { ...block, version: 2 }]) {
      const result = pageBlockRegistry.resolve(input);
      expect(result.status).toBe(input.version === 2 ? "unsupported-version" : "unknown");
      expect(result.block).toEqual(input);
    }
  });
  it("rejects invalid known props without dropping them", () => {
    const input = { ...block, props: { source: 42 } };
    expect(pageBlockRegistry.resolve(input)).toEqual({ status: "invalid-props", block: input });
  });
  it("rejects duplicate definitions and lists the latest version", () => {
    const definition = { type: "test.block", version: 1, label: "Test", insertable: true, props: BlockInstance };
    expect(() => createBlockRegistry([definition, definition])).toThrow();
    const registry = createBlockRegistry([definition, { ...definition, version: 2 }]);
    expect(registry.list().map((item) => item.version)).toEqual([2]);
  });
});
