import { describe, expect, it } from "vitest";
import { MarkdownManager } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { gardenTemplates, createGardenBlock } from "../apps/web/src/features/garden-ui/catalog";
import { markdownRoundTripMatches } from "../apps/web/src/utils/markdown-engine";

const manager = new MarkdownManager({ extensions: [StarterKit] });
const fence = (value: string) => "\x60\x60\x60garden\n" + value + "\n\x60\x60\x60";

describe("TipTap Garden Markdown codec", () => {
  it.each(gardenTemplates.map(template => [template.block.type, template] as const))(
    "preserves %s block payload",
    (_type, template) => {
      const payload = JSON.stringify(createGardenBlock(template), null, 2);
      const source = "# Memória\n\n" + fence(payload);
      const parsed = manager.parse(source);
      const block = parsed.content?.find(node => node.type === "codeBlock");
      expect(block?.attrs?.language).toBe("garden");
      expect(block?.content?.map(node => node.text).join("")).toBe(payload);
      expect(markdownRoundTripMatches(source, manager.serialize(parsed))).toBe(true);
    },
  );
  it("preserves opaque future blocks without schema coercion", () => {
    const source = fence(JSON.stringify({ type: "future-widget", unknown: { value: 42 } }));
    expect(markdownRoundTripMatches(source, manager.serialize(manager.parse(source)))).toBe(true);
  });
});
