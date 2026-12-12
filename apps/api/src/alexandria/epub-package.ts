import { resolveEpubPath } from "./epub-path";

type Archive = { readText(path: string): Promise<string> };
type Chapter = { path: string; id: string };

/** Extract EPUB package metadata using the Worker streaming markup parser. */
async function elements(xml: string, tag: string, attributes: string[]) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw new Error("Unsupported XML declaration");
  const rows: Record<string, string>[] = [];
  const rewriter = new HTMLRewriter().on(tag, {
    element(element) {
      const row: Record<string, string> = {};
      for (const key of attributes) row[key] = element.getAttribute(key) ?? "";
      rows.push(row);
    },
  });
  await rewriter
    .transform(
      new Response(xml, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }),
    )
    .arrayBuffer();
  return rows;
}

export async function readEpubPackage(archive: Archive): Promise<Chapter[]> {
  const container = await archive.readText("META-INF/container.xml");
  const roots = await elements(container, "rootfile", [
    "full-path",
    "media-type",
  ]);
  const root = roots.find(
    (item) => item["media-type"] === "application/oebps-package+xml",
  );
  if (!root?.["full-path"]) throw new Error("Missing EPUB package");
  const packagePath = resolveEpubPath("container.xml", root["full-path"]);
  const xml = await archive.readText(packagePath);
  const items = await elements(xml, "manifest item", [
    "id",
    "href",
    "media-type",
  ]);
  const spine = await elements(xml, "spine itemref", ["idref", "linear"]);
  const manifest = new Map<string, Record<string, string>>();
  for (const item of items) {
    if (!item.id || manifest.has(item.id))
      throw new Error("Invalid EPUB manifest");
    manifest.set(item.id, item);
  }
  const chapters: Chapter[] = [];
  for (const ref of spine) {
    if (ref.linear === "no") continue;
    const item = manifest.get(ref.idref);
    if (!item) throw new Error("Missing EPUB spine item");
    if (!["application/xhtml+xml", "text/html"].includes(item["media-type"])) {
      throw new Error("Unsupported EPUB spine media type");
    }
    chapters.push({
      id: ref.idref,
      path: resolveEpubPath(packagePath, item.href),
    });
  }
  if (!chapters.length || chapters.length > 1024)
    throw new Error("Invalid EPUB reading order");
  return chapters;
}
