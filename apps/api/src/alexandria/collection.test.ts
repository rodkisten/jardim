import { describe, expect, it } from "vitest";
import { validateChapterUrls } from "./collection";

const catalog = "https://www.vatican.va/archive/index.htm";
describe("collection selection", () => {
  it("preserves order and strips fragments", () => {
    expect(
      validateChapterUrls(catalog, [
        "https://www.vatican.va/b.htm#x",
        "https://www.vatican.va/a.htm",
      ]),
    ).toEqual(["https://www.vatican.va/b.htm", "https://www.vatican.va/a.htm"]);
  });
  it("rejects duplicate and cross-provider chapters", () => {
    expect(() =>
      validateChapterUrls(catalog, [catalog, catalog + "#x"]),
    ).toThrow();
    expect(() =>
      validateChapterUrls(catalog, ["https://gutenberg.org/a.htm"]),
    ).toThrow();
  });
});
