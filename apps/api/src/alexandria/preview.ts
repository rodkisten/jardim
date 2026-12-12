import { auditCatechism } from "./catechism-integrity";
import { acquireCollection } from "./collection";
import { parsePdfManifest } from "./pdf-manifest";
import { PDF_PARSER_VERSION } from "./pdf-text";
import { acquireDocument } from "./acquire";
import { parseSourceHtml } from "./adapters";

import { parseEpub, EPUB_PARSER_VERSION } from "./epub";

export const PARSER_VERSION = "html-v8";

/** Preview bounded plain text, never executable source markup. */
export async function previewEdition(
  url: string,
  manifest?: unknown,
  chapters?: unknown,
) {
  const collection =
    chapters === undefined ? null : await acquireCollection(url, chapters);
  const original = collection ?? (await acquireDocument(url));
  const parsed =
    collection ??
    (await parseDocument(
      original as Awaited<ReturnType<typeof acquireDocument>>,
      manifest,
    ));
  return {
    url: original.url,
    sourceId: original.sourceId,
    contentType: original.contentType,
    sha256: original.sha256,
    parserVersion: parsed.parserVersion,
    contentSha256: await readingDigest(parsed.units),
    documents: collection?.documents,
    unitCount: parsed.units.length,
    catechismIntegrity: /\/cathechism_po\//i.test(
      new URL(original.url).pathname,
    )
      ? auditCatechism(parsed.units)
      : undefined,
    sample: parsed.units.slice(0, 8).map((unit) => ({
      ordinal: unit.ordinal,
      reference: unit.reference,
      body: unit.body.slice(0, 1200),
    })),
  };
}

export async function parseDocument(
  original: Awaited<ReturnType<typeof acquireDocument>>,
  manifest?: unknown,
) {
  if (original.contentType === "application/pdf") {
    const parsed = parsePdfManifest(manifest, original.sha256);
    if (!parsed.units.length) throw new Error("PDF requires OCR");
    return { ...parsed, parserVersion: PDF_PARSER_VERSION };
  }
  if (original.html === null)
    return {
      units: await parseEpub(original.bytes),
      parserVersion: EPUB_PARSER_VERSION,
    };
  return {
    ...(await parseSourceHtml(original.url, original.html)),
    parserVersion: PARSER_VERSION,
  };
}

/** Bind reviewed reading units to the final import. */
export async function readingDigest(units: readonly unknown[]) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(units)),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
