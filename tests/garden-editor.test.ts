import { describe, expect, it } from "vitest";
import {
  gardenTemplates,
  gardenPlannedTemplates,
  createGardenBlock,
  normalizeBlockQuery,
} from "../apps/web/src/features/garden-ui/catalog";
import {
  GardenBlock,
  parseGardenBlock,
} from "../apps/web/src/features/garden-ui/schema";
import {
  gardenMarkdownParts,
  formatMarkdown,
  markdownRoundTripMatches,
} from "../apps/web/src/utils/markdown-engine";

const fence = (value: unknown) =>
  "\x60\x60\x60garden\n" + JSON.stringify(value, null, 2) + "\n\x60\x60\x60";
describe("Garden editor preservation", () => {
  it("covers every catalog type with unique valid blocks", () => {
    const types = gardenTemplates.map((template) => template.block.type);
    expect(new Set(types).size).toBe(types.length);
    expect(new Set(types)).toEqual(
      new Set(GardenBlock.options.map((schema) => schema.shape.type.value)),
    );
    for (const template of gardenTemplates) {
      const first = createGardenBlock(template),
        second = createGardenBlock(template);
      expect(first.id).not.toBe(second.id);
      expect(parseGardenBlock(JSON.stringify(first)).ok).toBe(true);
    }
  });
  it("preserves all catalog blocks, prose and theme through markdown formatting", () => {
    const theme = { type: "theme", primary: "#BBA1EF" };
    const source = [
      "# Diário",
      fence(theme),
      "Texto **importante**",
      ...gardenTemplates.map((t) => fence(createGardenBlock(t))),
    ].join("\n\n");
    const converted = formatMarkdown(source);
    expect(markdownRoundTripMatches(source, converted)).toBe(true);
    const blocks = (text: string) =>
      gardenMarkdownParts(text).flatMap((p) =>
        p.type === "garden" ? [JSON.parse(p.source)] : [],
      );
    expect(blocks(converted)).toEqual(blocks(source));
  });
  it("rejects lost identities, changed values and removed themes", () => {
    const block = createGardenBlock(
      gardenTemplates.find((t) => t.block.type === "metric")!,
    );
    expect(
      markdownRoundTripMatches(
        fence(block),
        fence({ ...block, id: "different" }),
      ),
    ).toBe(false);
    expect(
      markdownRoundTripMatches(fence(block), fence({ ...block, value: 999 })),
    ).toBe(false);
    expect(
      markdownRoundTripMatches(
        fence({ type: "theme", primary: "#BBA1EF" }) + "\n\n" + fence(block),
        fence(block),
      ),
    ).toBe(false);
  });
  it("normalizes accent insensitive searches", () =>
    expect(normalizeBlockQuery("Gráfico")).toBe("grafico"));
});

it("registers embedded DevTools without standalone insertion", () => {
  expect(gardenPlannedTemplates).toHaveLength(11);
  expect(new Set(gardenPlannedTemplates.map((t) => t.type)).size).toBe(11);
  for (const template of gardenPlannedTemplates) {
    expect(template.disabled).toBe(true);
    expect(template.status).toBe("embedded");
    expect(gardenTemplates.some((t) => t.block.type === template.type)).toBe(
      false,
    );
  }
});
