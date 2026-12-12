import { parsePdfText } from "./pdf-text";

type Page = { page: number; text: string };

/** Consume the existing Scriptorium staging manifest without changing page identities. */
export function parsePdfManifest(input: unknown, expectedSha256: string) {
  if (!input || typeof input !== "object")
    throw new Error("Invalid PDF manifest");
  const manifest = input as Record<string, unknown>;
  if (
    manifest.schemaVersion !== 1 ||
    manifest.status !== "requires-review" ||
    !/^[a-f0-9]{64}$/.test(expectedSha256) ||
    manifest.sourceSha256 !== expectedSha256 ||
    !Array.isArray(manifest.pages) ||
    manifest.pages.length !== manifest.pageCount ||
    manifest.pages.length > 5000
  )
    throw new Error("Invalid PDF manifest metadata");
  let size = 0;
  const pages = manifest.pages.map((value: unknown, index: number) => {
    if (!value || typeof value !== "object")
      throw new Error("Invalid PDF page");
    const page = value as Partial<Page>;
    if (
      page.page !== index + 1 ||
      typeof page.text !== "string" ||
      page.text.includes("\f")
    ) {
      throw new Error("Invalid PDF page sequence");
    }
    size += page.text.length + 1;
    if (size > 16_000_000) throw new Error("PDF text exceeds limit");
    return page.text;
  });
  return parsePdfText(pages.join("\f") + (pages.length ? "\f" : ""));
}
