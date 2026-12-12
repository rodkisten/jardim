import { afterEach, describe, expect, it, vi } from "vitest";
import { readEpubPackage } from "./epub-package";

// Test the package orchestration independently of the Worker-native XML/HTML runtime.
class FixtureRewriter {
  private selector = "";
  private handler:
    | { element(element: { getAttribute(key: string): string | null }): void }
    | undefined;
  on(selector: string, handler: NonNullable<FixtureRewriter["handler"]>) {
    this.selector = selector;
    this.handler = handler;
    return this;
  }
  transform(response: Response) {
    return new Response(
      new ReadableStream({
        start: async (controller) => {
          try {
            const xml = await response.text();
            const tag = this.selector.split(" ").at(-1);
            for (const match of xml.matchAll(
              new RegExp("<" + tag + "\\s+([^>]+)>", "g"),
            )) {
              const attrs = new Map(
                Array.from(
                  match[1]!.matchAll(/([\w-]+)="([^"]*)"/g),
                  (item) => [item[1]!, item[2]!],
                ),
              );
              this.handler?.element({
                getAttribute: (key) => attrs.get(key) ?? null,
              });
            }
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      }),
    );
  }
}

const files = {
  "META-INF/container.xml":
    '<container><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></container>',
  "OPS/book.opf":
    '<package><manifest><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
};
function archive(overrides: Record<string, string> = {}) {
  const entries: Record<string, string> = { ...files, ...overrides };
  return {
    async readText(path: string) {
      if (!(path in entries)) throw new Error("Missing fixture");
      return entries[path]!;
    },
  };
}
afterEach(() => vi.unstubAllGlobals());
describe("EPUB package orchestration", () => {
  it("uses spine order instead of manifest order", async () => {
    vi.stubGlobal("HTMLRewriter", FixtureRewriter);
    expect(await readEpubPackage(archive())).toEqual([
      { id: "a", path: "OPS/a.xhtml" },
      { id: "b", path: "OPS/b.xhtml" },
    ]);
  });
  it("rejects external XML entities before parsing", async () => {
    vi.stubGlobal("HTMLRewriter", FixtureRewriter);
    await expect(
      readEpubPackage(
        archive({ "META-INF/container.xml": "<!DOCTYPE container>" }),
      ),
    ).rejects.toThrow();
  });
});
