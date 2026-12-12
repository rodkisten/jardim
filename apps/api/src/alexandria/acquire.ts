import { decodeSourceHtml } from "./encoding";
import { identifySource } from "./sources";

const MAX_BYTES = 8_000_000;
const MAX_REDIRECTS = 4;

/** Acquire supported documents from the original registered provider, with bounded streaming. */
export async function acquireDocument(input: string) {
  const source = identifySource(input);
  if (!source) throw new Error("Unsupported source");
  let url = new URL(input);
  const signal = AbortSignal.timeout(30_000);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (identifySource(url.href)?.id !== source.id) {
      throw new Error("Redirect outside source");
    }
    const response = await fetch(url.href, {
      redirect: "manual",
      signal,
      headers: {
        Accept:
          "text/html, application/xhtml+xml, application/epub+zip, application/pdf",
      },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get("location");
      if (!location || hop === MAX_REDIRECTS)
        throw new Error("Invalid redirect");
      url = new URL(location, url);
      continue;
    }
    const type = response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase();
    if (
      !response.ok ||
      !response.body ||
      ![
        "text/html",
        "application/xhtml+xml",
        "application/epub+zip",
        "application/pdf",
      ].includes(type ?? "") ||
      !source.formats.includes(
        type === "application/pdf"
          ? "pdf"
          : type === "application/epub+zip"
            ? "epub"
            : "html",
      ) ||
      Number(response.headers.get("content-length")) > MAX_BYTES
    ) {
      await response.body?.cancel();
      throw new Error(
        `Invalid source response (HTTP ${response.status}; ${type ?? "unknown content type"})`,
      );
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) throw new Error("Source exceeds byte limit");
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    return {
      sourceId: source.id,
      url: url.href,
      bytes,
      sha256,
      contentType:
        type === "application/pdf"
          ? "application/pdf"
          : type === "application/epub+zip"
            ? "application/epub+zip"
            : "text/html",
      html:
        type === "application/pdf" || type === "application/epub+zip"
          ? null
          : decodeSourceHtml(bytes, response.headers.get("content-type")),
    };
  }
  throw new Error("Redirect limit exceeded");
}
