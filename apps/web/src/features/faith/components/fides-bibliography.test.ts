import { describe, expect, it } from "vitest";
import { fidesPending, fidesSources } from "./fides-bibliography";

describe("Fides bibliography", () => {
  it("keeps unique identifiers and HTTPS reading destinations", () => {
    expect(new Set(fidesSources.map((work) => work.id)).size).toBe(
      fidesSources.length,
    );
    for (const work of fidesSources) {
      const url = new URL(work.url);
      expect(url.protocol).toBe("https:");
      expect(["www.vatican.va", "www.newadvent.org", "www.gutenberg.org"]).toContain(
        url.hostname,
      );
      expect(work.reading).not.toBe("");
    }
  });

  it("tracks all nine distinct academic works without an asserted free edition", () => {
    expect(fidesPending).toHaveLength(9);
    expect(new Set(fidesPending.map((work) => work.title)).size).toBe(9);
    expect(fidesPending.every((work) => !("url" in work))).toBe(true);
  });
});
