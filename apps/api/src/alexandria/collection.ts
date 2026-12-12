import { acquireDocument } from "./acquire";
import { identifySource } from "./sources";
import { parseSourceHtml } from "./adapters";
import type { ReadingUnit } from "./normalize";

export const COLLECTION_VERSION = "html-collection-v7";

export function validateChapterUrls(
  catalog: string,
  chapters: unknown,
): string[] {
  const source = identifySource(catalog);
  if (
    !source ||
    !Array.isArray(chapters) ||
    !chapters.length ||
    chapters.length > 40
  ) {
    throw new Error("Invalid chapter selection");
  }
  const urls = chapters.map((value) => {
    if (typeof value !== "string" || identifySource(value)?.id !== source.id) {
      throw new Error("Invalid chapter selection");
    }
    const url = new URL(value);
    url.hash = "";
    return url.href;
  });
  if (new Set(urls).size !== urls.length)
    throw new Error("Duplicate chapter URL");
  return urls;
}

/** Explicit ordered selection; no recursive crawl or implicit import. */
export async function acquireCollection(catalog: string, chapters: unknown) {
  const urls = validateChapterUrls(catalog, chapters);
  const units: ReadingUnit[] = [];
  const documents: { url: string; sha256: string; unitCount: number }[] = [];
  const originals: Awaited<ReturnType<typeof acquireDocument>>[] = [];
  let totalBytes = 0;
  for (const url of urls) {
    const original = await acquireDocument(url);
    totalBytes += original.bytes.length;
    if (totalBytes > 24_000_000 || original.html === null)
      throw new Error("Invalid collection content");
    if (documents.some((document) => document.url === original.url))
      throw new Error("Duplicate chapter URL");
    originals.push(original);
    const parsed = await parseSourceHtml(original.url, original.html);
    documents.push({
      url: original.url,
      sha256: original.sha256,
      unitCount: parsed.units.length,
    });
    for (const unit of parsed.units) {
      units.push({
        ...unit,
        ordinal: units.length,
        reference: /^§\d+$/.test(unit.reference)
          ? unit.reference
          : (documents.length + " · " + unit.reference).slice(0, 256),
      });
      if (units.length > 50_000)
        throw new Error("Collection exceeds unit limit");
    }
  }
  const bytes = new TextEncoder().encode(
    JSON.stringify({ catalog, documents }),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const sha256 = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return {
    url: catalog,
    sourceId: identifySource(catalog)!.id,
    bytes,
    sha256,
    contentType: "application/json",
    units,
    parserVersion: COLLECTION_VERSION,
    documents,
    originals,
  };
}
