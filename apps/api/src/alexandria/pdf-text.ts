import { normalizeBlocks, type SourceBlock } from "./normalize";

export const PDF_PARSER_VERSION = "pdf-text-v1";

/** Normalize page-delimited Poppler output without inventing text for scanned pages. */
export function parsePdfText(text: string) {
  if (text.length > 16_000_000) throw new Error("PDF text exceeds limit");
  const pages = text.replace(/\r\n?/g, "\n").split("\f");
  if (pages.at(-1) === "") pages.pop();
  if (pages.length > 5000) throw new Error("Too many PDF pages");
  const blocks: SourceBlock[] = [];
  const emptyPages: number[] = [];
  for (const [index, page] of pages.entries()) {
    const sourcePage = index + 1;
    const paragraphs = page
      .split(/\n[\t ]*\n+/)
      .map((value) => value.trim())
      .filter(Boolean);
    if (!paragraphs.length) emptyPages.push(sourcePage);
    for (const [ordinal, paragraph] of paragraphs.entries()) {
      blocks.push({
        sourcePage,
        reference: "p. " + sourcePage + " · " + (ordinal + 1),
        text: paragraph,
      });
    }
  }
  return {
    units: normalizeBlocks(blocks),
    pageCount: pages.length,
    emptyPages,
  };
}
