import { embedUrl } from "../../../utils/cultural-link";
import { safeWebUrl } from "../../../utils/link-preview";

export function normalizeSocialBlocks(
  content: import("@tiptap/core").JSONContent[] = [],
) {
  return content.map((node) => {
    if (node.type !== "paragraph" || !node.content?.length) return node;
    if (
      !node.content.every(
        (part) =>
          part.type === "text" &&
          !part.marks?.some((mark) => mark.type !== "link"),
      )
    )
      return node;
    const text = node.content
      .map((part) => part.text ?? "")
      .join("")
      .trim();
    const url = /^https?:\/\/\S+$/i.test(text) && safeWebUrl(text);
    return url
      ? {
          type: "jardimCulturalEmbed",
          attrs: {
            href: url.href,
            mode: embedUrl(url.href) ? "embed" : "card",
          },
        }
      : node;
  });
}
