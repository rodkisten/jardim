import type { acquireDocument } from "./acquire";

/** Keep immutable originals private and separate from registered edition objects. */
export async function archiveCollectionPages(
  bucket: R2Bucket,
  owner: string,
  pages: readonly Awaited<ReturnType<typeof acquireDocument>>[],
) {
  for (const page of pages) {
    const key = "scriptorium/" + owner + "/pages/" + page.sha256;
    await bucket.put(key, page.bytes, {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: "application/octet-stream" },
      customMetadata: { sourceUrl: page.url, sha256: page.sha256 },
    });
    const stored = await bucket.head(key);
    if (
      !stored ||
      stored.customMetadata?.sha256 !== page.sha256 ||
      stored.size !== page.bytes.length
    ) {
      throw new Error("Original chapter archive differs");
    }
  }
}
