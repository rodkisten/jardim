/** Resolve an EPUB archive reference without permitting traversal outside its root. */
export function resolveEpubPath(base: string, href: string): string {
  const raw = href.split("#")[0] ?? "";
  if (!raw || raw.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    throw new Error("Invalid EPUB reference");
  }
  const decoded = decodeURIComponent(raw);
  if (
    decoded.includes("\\") ||
    decoded.includes("\0") ||
    decoded.startsWith("/") ||
    decoded.includes(":")
  ) {
    throw new Error("Invalid EPUB path");
  }
  const parts = base.split("/").slice(0, -1).filter(Boolean);
  for (const segment of decoded.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!parts.length) throw new Error("EPUB path escapes archive");
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  if (!parts.length) throw new Error("Empty EPUB path");
  return parts.join("/");
}
