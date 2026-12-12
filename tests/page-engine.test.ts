import { describe, expect, it } from "vitest";
import { BlockInstance, Page } from "@rodkisten/jardim-contracts/page-engine";
import { RichDocument } from "@rodkisten/jardim-contracts";
import { newBlockId } from "../apps/web/src/features/page-engine/adapters/block-identity";
import {
  blockToGardenSource,
  gardenSourceToBlock,
  inspectGardenSource,
} from "../apps/web/src/features/page-engine/adapters/garden-source";
import {
  pageToRichDocument,
  richDocumentToPage,
} from "../apps/web/src/features/page-engine/adapters/rich-document";
import {
  createGardenBlock,
  gardenTemplates,
} from "../apps/web/src/features/garden-ui/catalog";

const metadata = { id: "d8edafc1-4a46-41c8-9000-2208106f2820", slug: "memory" };
const gardenNode = (source: string) => ({
  type: "codeBlock",
  attrs: { language: "garden", custom: "keep" },
  content: [{ type: "text", text: source }],
});
const legacy = (content: unknown[]) =>
  RichDocument.parse({ type: "doc", content });

describe("Page Engine contracts", () => {
  it("validates new and persisted identities", () => {
    const id = newBlockId();
    expect(id).not.toBe(newBlockId());
    const block = BlockInstance.parse({
      id,
      type: "text",
      version: 1,
      props: { value: "hello" },
    });
    const page = Page.parse({
      ...metadata,
      kind: "custom",
      schemaVersion: 1,
      blocks: [block],
    });
    expect(Page.parse(JSON.parse(JSON.stringify(page)))).toEqual(page);
    expect(Page.safeParse({ ...page, schemaVersion: 2 }).success).toBe(false);
    expect(BlockInstance.safeParse({ ...block, version: 0 }).success).toBe(
      false,
    );
    expect(
      BlockInstance.safeParse({ ...block, props: { value: undefined } })
        .success,
    ).toBe(false);
  });
  it("rejects duplicate block IDs across nesting levels", () => {
    const child = { id: "duplicate", type: "text", version: 1, props: {} };
    const page = {
      ...metadata,
      kind: "custom",
      schemaVersion: 1,
      blocks: [{ ...child, children: [child] }],
    };
    expect(Page.safeParse(page).success).toBe(false);
  });
});

describe("RichDocument compatibility", () => {
  it("round-trips mixed nodes, unknown payloads, marks, attachments and Garden source", () => {
    const source =
      '{ "id": "metric-1", "type": "future-widget", "extra": [1,2] }';
    const doc = legacy([
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "title", marks: [{ type: "bold" }] }],
      },
      {
        type: "jardimMedia",
        attrs: { id: "d8edafc1-4a46-41c8-9000-2208106f2820" },
      },
      {
        type: "unknown-node",
        attrs: { future: true },
        content: [null, 1, ["opaque"]],
      },
      gardenNode(source),
      gardenNode("{invalid JSON"),
      gardenNode('{"type":"theme","primary":"#aaa"}'),
      null,
    ]);
    const before = structuredClone(doc);
    const page = richDocumentToPage(doc, metadata);
    expect(pageToRichDocument(page)).toEqual(before);
    expect(doc).toEqual(before);
    expect(richDocumentToPage(doc, metadata)).toEqual(page);
    expect(page.blocks[3].id).toBe("garden:metric-1:0");
    expect(page.blocks[4].type).toBe("garden.rich-node");
  });
  it("keeps existing widget identities stable and disambiguates duplicated source IDs", () => {
    const node = gardenNode('{"id":"same","type":"metric","version":1}');
    const page = richDocumentToPage(legacy([node, node]), metadata);
    expect(page.blocks.map((block) => block.id)).toEqual([
      "garden:same:0",
      "garden:same:1",
    ]);
    const reversed = { ...page, blocks: [...page.blocks].reverse() };
    expect(Page.parse(reversed).blocks.map((block) => block.id)).toEqual([
      "garden:same:1",
      "garden:same:0",
    ]);
    expect(pageToRichDocument(reversed)).toEqual(legacy([node, node]));
    const distinct = gardenNode('{"id":"other","type":"metric","version":1}');
    expect(
      richDocumentToPage(legacy([distinct, node]), metadata).blocks[1].id,
    ).toBe(page.blocks[0].id);
  });
});

describe("RichDocument export safeguards", () => {
  it("preserves absent and empty content separately", () => {
    for (const doc of [
      { type: "doc" as const },
      { type: "doc" as const, content: [] },
    ]) {
      expect(pageToRichDocument(richDocumentToPage(doc, metadata))).toEqual(
        doc,
      );
    }
  });
  it("rejects unsupported blocks and composition rather than losing data", () => {
    const page = richDocumentToPage(legacy([{ type: "paragraph" }]), metadata);
    const block = page.blocks[0];
    expect(() =>
      pageToRichDocument({
        ...page,
        blocks: [{ ...block, type: "live.timeline" }],
      }),
    ).toThrow();
    expect(() =>
      pageToRichDocument({
        ...page,
        blocks: [{ ...block, layout: { span: "half" } }],
      }),
    ).toThrow();
    expect(() => pageToRichDocument({ ...page, kind: "system" })).toThrow();
  });
});

describe("Garden source compatibility", () => {
  it.each(
    gardenTemplates.map((template) => [template.block.type, template] as const),
  )("preserves %s without normalization", (_type, template) => {
    const source = JSON.stringify(createGardenBlock(template), null, 2);
    const block = gardenSourceToBlock(source, newBlockId());
    expect(blockToGardenSource(block)).toBe(source);
    expect(inspectGardenSource(source).ok).toBe(true);
    const page = richDocumentToPage(legacy([gardenNode(source)]), metadata);
    expect(pageToRichDocument(page)).toEqual(legacy([gardenNode(source)]));
  });
  it.each([
    "{invalid",
    '{"type":"future","extra":42}',
    '  {"type":"theme"}\n',
    "",
  ])("preserves opaque source %s", (source) => {
    const block = gardenSourceToBlock(source, newBlockId());
    expect(blockToGardenSource(block)).toBe(source);
    const page = richDocumentToPage(legacy([]), metadata);
    const doc = pageToRichDocument({ ...page, blocks: [block] });
    expect(doc.content).toEqual([
      {
        type: "codeBlock",
        attrs: { language: "garden" },
        content: source ? [{ type: "text", text: source }] : [],
      },
    ]);
  });
});
