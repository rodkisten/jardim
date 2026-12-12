import { parsePdfText, PDF_PARSER_VERSION } from "./pdf-text";

type Extractor = (bytes: Uint8Array) => Promise<string>;

/** Keep binary extraction behind a trusted service boundary. */
export async function extractPdf(bytes: Uint8Array, extractor: Extractor) {
  if (
    bytes.byteLength > 8_000_000 ||
    bytes.byteLength < 5 ||
    new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-"
  ) {
    throw new Error("Invalid PDF input");
  }
  const parsed = parsePdfText(await extractor(bytes));
  if (!parsed.units.length)
    throw new Error("PDF has no extractable text; OCR required");
  return { ...parsed, parserVersion: PDF_PARSER_VERSION };
}
