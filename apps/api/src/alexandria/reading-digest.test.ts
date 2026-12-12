import { describe, expect, it } from "vitest";
import { readingDigest } from "./preview";

describe("reviewed reading identity", () => {
  it("is deterministic and sensitive to text and ordinal changes", async () => {
    const units = [
      { reference: "p. 1", ordinal: 0, body: "Texto", sourcePage: 1 },
    ];
    const digest = await readingDigest(units);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(await readingDigest(structuredClone(units))).toBe(digest);
    expect(
      await readingDigest([{ ...units[0], body: "Outro texto" }]),
    ).not.toBe(digest);
    expect(await readingDigest([{ ...units[0], ordinal: 1 }])).not.toBe(digest);
  });
});
