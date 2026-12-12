import { getSchema } from "@tiptap/core";
import { MarkdownManager } from "@tiptap/markdown";
import { RichDocument } from "@rodkisten/jardim-contracts";
import {
  hasGardenMarkdown,
  markdownRoundTripMatches,
  normalizeLegacyTables,
} from "../../../utils/markdown-engine";
import { GardenCodeViews } from "../../garden-ui/GardenCodeViews";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import Highlight from "@tiptap/extension-highlight";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import Typography from "@tiptap/extension-typography";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { CulturalEmbedNode } from "../../editor/components/CulturalEmbedNode";
import { ScriptureNode } from "../../editor/components/ScriptureNode";
import { MediaNode } from "../../media/components/MediaNode";
import type { Draft } from "../../../utils/draft";
import { normalizeSocialBlocks } from "./normalize-social-blocks";

export function createDiaryExtensions() {
  return [
    TableKit.configure({ table: { resizable: false } }),
    MediaNode,
    CulturalEmbedNode,
    ScriptureNode,
    Markdown,
    GardenCodeViews,
    Highlight,
    TaskList,
    TaskItem.configure({ nested: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Typography,
    StarterKit.configure({
      link: { autolink: true, linkOnPaste: true, openOnClick: false },
    }),
    Placeholder.configure({ placeholder: "O que você quer lembrar de hoje?" }),
  ];
}

export function createDiaryContent(
  draft: Draft,
): import("@tiptap/core").JSONContent {
  return draft.document
    ? {
        type: "doc",
        content: normalizeSocialBlocks(
          draft.document.content as
            | import("@tiptap/core").JSONContent[]
            | undefined,
        ),
      }
    : {
        type: "doc",
        content: normalizeSocialBlocks(
          draft.body.split("\n").map((line) => ({
            type: "paragraph",
            content: line ? [{ type: "text", text: line }] : [],
          })),
        ),
      };
}

/** Only replace a legacy document when it contains the exact source as plain paragraphs. */
function isLiteralMarkdownDocument(draft: Draft): boolean {
  const nodes = draft.document?.content as
    | import("@tiptap/core").JSONContent[]
    | undefined;
  if (!nodes?.length) return false;
  if (
    !nodes.every(
      (node) =>
        node.type === "paragraph" &&
        (!node.attrs ||
          Object.values(node.attrs).every((value) => value == null)) &&
        (node.content ?? []).every(
          (child) => child.type === "text" && !child.marks?.length,
        ),
    )
  ) {
    return false;
  }
  return (
    nodes
      .map((node) =>
        (node.content ?? []).map((child) => child.text ?? "").join(""),
      )
      .join("\n") === draft.body
  );
}

/** Promote legacy Markdown only when the complete editor codec preserves it. */
export function createDiaryInitialState(draft: Draft) {
  const extensions = createDiaryExtensions();
  const fallback = createDiaryContent(draft);
  const garden = hasGardenMarkdown(draft.body);
  const structured =
    /^(?: {0,3}(?:#{1,6}\s|\x60{3}|~{3}|>\s|[-*+]\s|\d+\.\s)|\s*\|)/m.test(
      draft.body,
    );
  if (
    !garden &&
    (!structured || (draft.document && !isLiteralMarkdownDocument(draft)))
  ) {
    return { extensions, content: fallback, markdown: null };
  }
  try {
    const codec = new MarkdownManager({ extensions });
    const schema = getSchema(extensions);
    const node = schema.nodeFromJSON(
      codec.parse(normalizeLegacyTables(draft.body)),
    );
    node.check();
    const content: import("@tiptap/core").JSONContent = JSON.parse(
      JSON.stringify(node.toJSON()),
    );
    if (
      RichDocument.safeParse(content).success &&
      markdownRoundTripMatches(draft.body, codec.serialize(content)) &&
      (!draft.document ||
        JSON.stringify(draft.document.content) ===
          JSON.stringify(content.content) ||
        isLiteralMarkdownDocument(draft))
    ) {
      return { extensions, content, markdown: null };
    }
  } catch {
    // Preserve the original source when conversion cannot be proven safe.
  }
  return { extensions, content: fallback, markdown: draft.body };
}
