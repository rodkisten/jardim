import { describe, expect, it } from "vitest";
import {
  collectionItemId,
  reorderCollection,
} from "../apps/web/src/features/garden-ui/collection-reorder";

import {
  createGardenBlock,
  gardenTemplates,
} from "../apps/web/src/features/garden-ui/catalog";
import { updateGardenInlineField } from "../apps/web/src/features/garden-ui/inline-update";
import { parseGardenBlock } from "../apps/web/src/features/garden-ui/schema";

describe("reorderCollection", () => {
  it("preserves identity and does not mutate the input", () => {
    const a = { id: "a" };
    const b = { id: "b" };
    const items = [a, b];
    const next = reorderCollection(items, 0, 1);
    expect(next).toEqual([b, a]);
    expect(next?.[1]).toBe(a);
    expect(items).toEqual([a, b]);
  });
  it("rejects invalid indices and no-op moves", () => {
    for (const [from, to] of [
      [-1, 0],
      [0, 2],
      [0, 0],
      [0.5, 1],
    ]) {
      expect(reorderCollection(["a", "b"], from!, to!)).toBeNull();
    }
  });
});

describe("collection identities", () => {
  it("preserves explicit IDs and uses distinct ephemeral positions for legacy items", () => {
    expect([{ id: "item-a" }, { id: "item-b" }].map(collectionItemId)).toEqual([
      "item-a",
      "item-b",
    ]);
    expect(["same", "same"].map(collectionItemId)).toEqual([
      "position:0",
      "position:1",
    ]);
    expect([["same"], ["same"]].map(collectionItemId)).toEqual([
      "position:0",
      "position:1",
    ]);
  });
});

describe("schema-safe collection edits", () => {
  const collections = [
    ["dashboard", "metrics"],
    ["pipeline", "steps"],
    ["flashcards", "cards"],
    ["checklist", "items"],
    ["project-board", "items"],
    ["grid", "children"],
    ["tabs", "items"],
    ["accordion", "items"],
    ["links", "items"],
    ["gallery", "items"],
    ["timeline", "items"],
    ["table", "rows"],
  ] as const;

  it.each(collections)(
    "round-trips %s reordering without changing payload identity",
    (type, path) => {
      const template = gardenTemplates.find(
        (entry) => entry.block.type === type,
      )!;
      const block = createGardenBlock(template);
      const collection = (block as unknown as Record<string, unknown[]>)[path];
      expect(collection.length).toBeGreaterThan(0);
      // Some templates contain only one item; add another valid, distinct item for the test.
      const items =
        collection.length > 1
          ? collection
          : [
              collection[0],
              collection[0] &&
              typeof collection[0] === "object" &&
              "id" in collection[0]
                ? { ...collection[0], id: "another-item" }
                : structuredClone(collection[0]),
            ];
      const original = JSON.stringify(block);
      const next = reorderCollection(items, 0, 1)!;
      const source = updateGardenInlineField(block, path, next);
      expect(source).not.toBeNull();
      const parsed = parseGardenBlock(source!);
      expect(parsed.ok).toBe(true);
      expect(JSON.parse(source!)).toMatchObject({
        id: block.id,
        type,
        [path]: next,
      });
      expect(JSON.stringify(block)).toBe(original);
    },
  );
});
