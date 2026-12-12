import { archiveCollectionPages } from "./archive-pages";
import { acquireCollection } from "./collection";
import { parseDocument, readingDigest } from "./preview";
import { importUnits, registerEdition } from "../scriptorium-import";
import { acquireDocument } from "./acquire";
import { unitBatches } from "./normalize";

type ImportRequest = {
  url: string;
  expectedSha256: string;
  parserVersion: string;
  contentSha256: string;
  manifest?: unknown;
  chapters?: string[];
  title: string;
  label: string;
  kind: "book" | "document" | "catechism" | "bible";
  permission: {
    basis: "public-domain" | "open-license" | "private-authorized";
    evidence: string;
  };
};

/** Import an authorized edition without modifying existing reading units. */
export async function importHtmlEdition(
  db: D1Database,
  bucket: R2Bucket,
  owner: string,
  input: ImportRequest,
) {
  if (
    !owner ||
    !input ||
    !input.permission ||
    !["public-domain", "open-license", "private-authorized"].includes(
      input.permission.basis,
    ) ||
    typeof input.permission.evidence !== "string" ||
    !input.permission.evidence.trim() ||
    input.permission.evidence.length > 512 ||
    typeof input.title !== "string" ||
    !input.title.trim() ||
    input.title.length > 256 ||
    typeof input.label !== "string" ||
    !input.label.trim() ||
    input.label.length > 256 ||
    !["book", "document", "catechism", "bible"].includes(input.kind)
  ) {
    throw new Error("Invalid edition or missing permission evidence");
  }
  const collection =
    input.chapters === undefined
      ? null
      : await acquireCollection(input.url, input.chapters);
  const original = collection ?? (await acquireDocument(input.url));
  if (input.expectedSha256 !== original.sha256) {
    throw new Error("Preview changed; review the document again");
  }
  const parsed =
    collection ??
    (await parseDocument(
      original as Awaited<ReturnType<typeof acquireDocument>>,
      input.manifest,
    ));
  const contentSha256 = await readingDigest(parsed.units);
  if (input.contentSha256 !== contentSha256)
    throw new Error("Reviewed text changed");
  if (input.parserVersion !== parsed.parserVersion)
    throw new Error("Parser changed; preview again");
  const sourceKey = "scriptorium/" + owner + "/" + original.sha256;
  const existing = await bucket.head(sourceKey);
  if (
    existing &&
    (existing.customMetadata?.parserVersion !== parsed.parserVersion ||
      existing.customMetadata?.contentSha256 !== contentSha256)
  )
    throw new Error("Existing edition parser differs");
  if (!existing) {
    await bucket.put(sourceKey, original.bytes, {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: original.contentType },
      customMetadata: {
        sourceUrl: original.url,
        sourceId: original.sourceId,
        parserVersion: parsed.parserVersion,
        contentSha256,
        permissionBasis: input.permission.basis,
        permissionEvidence: input.permission.evidence,
      },
    });
  }
  const stored = await bucket.head(sourceKey);
  if (
    !stored ||
    stored.customMetadata?.parserVersion !== parsed.parserVersion ||
    stored.customMetadata?.contentSha256 !== contentSha256
  ) {
    throw new Error("Stored edition differs from reviewed text");
  }
  if (collection)
    await archiveCollectionPages(bucket, owner, collection.originals);
  const edition = await registerEdition(db, owner, {
    title: input.title,
    label: input.label,
    kind: input.kind,
    sourceSha256: original.sha256,
    sourceKey,
  });
  let inserted = 0;
  for (const batch of unitBatches(parsed.units)) {
    const result = await importUnits(db, owner, edition.id, batch);
    inserted += result.inserted;
  }
  return { editionId: edition.id, received: parsed.units.length, inserted };
}
