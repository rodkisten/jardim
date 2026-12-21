import { getSchema, type AnyExtension, type JSONContent } from "@tiptap/core";
import { Markdown, MarkdownManager } from "@tiptap/markdown";
import { TableKit } from "@tiptap/extension-table";
import Highlight from "@tiptap/extension-highlight";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import Typography from "@tiptap/extension-typography";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { RichDocument } from "@rodkisten/jardim-contracts";
import {
  hasGardenMarkdown,
  markdownRoundTripMatches,
  normalizeLegacyTables,
} from "../../../utils/markdown-engine";
import { GardenCodeViews } from "../../garden-ui/GardenCodeViews";
import { CulturalEmbedNode } from "../../editor/components/CulturalEmbedNode";
import { ScriptureNode } from "../../editor/components/ScriptureNode";
import { GitHubInlineNode } from "../../editor/components/GitHubInlineNode";
import { MediaNode } from "../../media/components/MediaNode";
import type { Draft } from "../../../utils/draft";
import { normalizeSocialBlocks } from "./normalize-social-blocks";

const MARKDOWN_BLOCK_PATTERN =
  /^(?: {0,3}(?:#{1,6}\s|`{3}|~{3}|>\s|[-*+]\s|\d+\.\s)|\s*\|)/m;

export function createDiaryExtensions(): AnyExtension[] {
  return [
    TableKit.configure({ table: { resizable: false } }),
    MediaNode,
    CulturalEmbedNode,
    ScriptureNode,
    GitHubInlineNode,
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

export function createDiaryContent(draft: Draft): JSONContent {
  if (draft.document) {
    return {
      type: "doc",
      content: normalizeSocialBlocks(
        draft.document.content as JSONContent[] | undefined,
      ),
    };
  }

  return {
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
  const nodes = draft.document?.content as JSONContent[] | undefined;
  if (!nodes?.length) return false;

  const isPlainParagraphs = nodes.every(
    (node) =>
      node.type === "paragraph" &&
      (!node.attrs ||
        Object.values(node.attrs).every((value) => value == null)) &&
      (node.content ?? []).every(
        (child) => child.type === "text" && !child.marks?.length,
      ),
  );

  if (!isPlainParagraphs) return false;

  const plainText = nodes
    .map((node) => (node.content ?? []).map((child) => child.text ?? "").join(""))
    .join("\n");

  return plainText === draft.body;
}

export type DiaryInitialState = {
  extensions: AnyExtension[];
  content: JSONContent;
  markdown: string | null;
};

/** Promote legacy Markdown only when the complete editor codec preserves it. */
export function createDiaryInitialState(draft: Draft): DiaryInitialState {
  const extensions = createDiaryExtensions();
  const fallback = createDiaryContent(draft);
  const garden = hasGardenMarkdown(draft.body);
  const structured = MARKDOWN_BLOCK_PATTERN.test(draft.body);

  if (
    !garden &&
    (!structured || (draft.document && !isLiteralMarkdownDocument(draft)))
  ) {
    return { extensions, content: fallback, markdown: null };
  }

  try {
    const codec = new MarkdownManager({ extensions });
    const schema = getSchema(extensions);
    const parsedJson = codec.parse(normalizeLegacyTables(draft.body));
    const node = schema.nodeFromJSON(parsedJson);
    node.check();

    const content = node.toJSON() as JSONContent;
    if (
      RichDocument.safeParse(content).success &&
      markdownRoundTripMatches(draft.body, codec.serialize(content)) &&
      (!draft.document ||
        isLiteralMarkdownDocument(draft) ||
        JSON.stringify(draft.document.content) === JSON.stringify(content.content))
    ) {
      return { extensions, content, markdown: null };
    }
  } catch (error) {
    if (import.meta.env.DEV) {
      console.debug("[diary-editor] Fallback to raw markdown:", error);
    }
  }

  return { extensions, content: fallback, markdown: draft.body };
}
