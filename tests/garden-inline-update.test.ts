import { expect, it } from "vitest";
import { musicFixtures } from "../apps/web/src/features/garden-ui/music/fixtures";
import { updateGardenInlineField } from "../apps/web/src/features/garden-ui/inline-update";

it("validates inline edits and protects widget identity", () => {
  const block = musicFixtures.find((item) => item.type === "mood-scatter")!;
  expect(updateGardenInlineField(block, "points.0.valence", -1)).toBeNull();
  expect(updateGardenInlineField(block, "id", "other")).toBeNull();
  expect(updateGardenInlineField(block, "__proto__.x", 1)).toBeNull();
  expect(
    JSON.parse(updateGardenInlineField(block, "points.0.valence", 0.5)!)
      .points[0].valence,
  ).toBe(0.5);
});
