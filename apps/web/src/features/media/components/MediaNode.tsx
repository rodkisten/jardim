import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import {
  mediaMarker,
  mediaMarkerId,
  mediaMarkerPlacement,
  mediaWidth,
} from "../../../utils/markdown-media";
import { MediaView } from "./MediaView";
export { MediaContext, MediaReplaceContext } from "../lib/media-context";
export const MediaNode = Node.create({
  name: "jardimMedia",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      id: { default: null },
      align: { default: "center" },
      size: { default: "full" },
      caption: { default: "" },
      widthPercent: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-jardim-media]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-jardim-media": "" }),
    ];
  },
  markdownTokenizer: {
    name: "jardimMedia",
    level: "block",
    start(src) {
      return src.indexOf("![Anexo](jardim-media:");
    },
    tokenize(src) {
      const raw = src.split("\n")[0];
      const id = mediaMarkerId(raw);
      return id
        ? { type: "jardimMedia", raw, id, ...mediaMarkerPlacement(raw) }
        : undefined;
    },
  },
  parseMarkdown(token, helpers) {
    return helpers.createNode("jardimMedia", {
      id: token.id,
      align: token.align ?? "center",
      size: token.size ?? "full",
      caption: token.caption ?? "",
      widthPercent: mediaWidth(token.widthPercent) ?? null,
    });
  },
  renderMarkdown(node) {
    return (
      mediaMarker(String(node.attrs?.id), {
        align: node.attrs?.align,
        size: node.attrs?.size,
        caption: node.attrs?.caption,
        widthPercent: node.attrs?.widthPercent,
      }) + "\n\n"
    );
  },
  addNodeView() {
    return ReactNodeViewRenderer(MediaView);
  },
});
