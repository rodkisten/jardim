import { BlockInstance, Page } from "@rodkisten/jardim-contracts/page-engine";
import { RichDocument } from "@rodkisten/jardim-contracts";
import { gardenBlockId, legacyBlockId } from "./block-identity";
import {
  blockToGardenSource,
  GARDEN_SOURCE_TYPE,
  legacyGardenIdentity,
} from "./garden-source";

const RICH_NODE_TYPE = "legacy.rich-node";
const GARDEN_NODE_TYPE = "garden.rich-node";
type JsonValue = BlockInstance["props"][string];
type PageMetadata = Pick<Page, "id" | "slug" | "title">;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function gardenSource(node: unknown): string | undefined {
  if (!record(node) || node.type !== "codeBlock" || !record(node.attrs)) return;
  if (node.attrs.language !== "garden" || !Array.isArray(node.content)) return;
  if (
    !node.content.every(
      (item) =>
        record(item) && item.type === "text" && typeof item.text === "string",
    )
  )
    return;
  return node.content.map((item: { text: string }) => item.text).join("");
}

/** Keep the entire original node, including marks, attributes and unknown fields. */
export function richDocumentToPage(
  document: RichDocument,
  metadata: PageMetadata,
): Page {
  const input = RichDocument.parse(document);
  const occurrences = new Map<string, number>();
  const blocks = (input.content ?? []).map((node, index): BlockInstance => {
    const source = gardenSource(node);
    const legacyId =
      source === undefined ? undefined : legacyGardenIdentity(source);
    let id = legacyBlockId(index);
    if (legacyId !== undefined) {
      const occurrence = occurrences.get(legacyId) ?? 0;
      occurrences.set(legacyId, occurrence + 1);
      id = gardenBlockId(legacyId, occurrence);
    }
    return BlockInstance.parse({
      id,
      type: source === undefined ? RICH_NODE_TYPE : GARDEN_NODE_TYPE,
      version: 1,
      props: { node: node as JsonValue },
    });
  });
  return Page.parse({
    ...metadata,
    kind: "document",
    schemaVersion: 1,
    blocks,
    legacy: {
      kind: "rich-document",
      contentPresent: input.content !== undefined,
    },
  });
}

function toRichNode(block: BlockInstance): JsonValue {
  if (block.type === GARDEN_SOURCE_TYPE) {
    const source = blockToGardenSource(block);
    return {
      type: "codeBlock",
      attrs: { language: "garden" },
      content: source ? [{ type: "text", text: source }] : [],
    };
  }
  if (
    (block.type !== RICH_NODE_TYPE && block.type !== GARDEN_NODE_TYPE) ||
    block.version !== 1 ||
    !Object.hasOwn(block.props, "node") ||
    Object.keys(block.props).length !== 1 ||
    block.children !== undefined ||
    block.layout !== undefined
  ) {
    throw new Error(
      "Page contains a block without a lossless RichDocument representation",
    );
  }
  return block.props.node;
}

/** Reject unsupported edits instead of silently flattening or dropping blocks. */
export function pageToRichDocument(page: Page): RichDocument {
  const input = Page.parse(page);
  if (input.kind !== "document") throw new Error("Expected a document page");
  if (input.legacy?.contentPresent === false && input.blocks.length === 0)
    return { type: "doc" };
  return RichDocument.parse({
    type: "doc",
    content: input.blocks.map(toRichNode),
  });
}
