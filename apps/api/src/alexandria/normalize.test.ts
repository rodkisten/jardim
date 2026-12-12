import { describe, expect, it } from "vitest";
import { normalizeBlocks, unitBatches } from "./normalize";
import { parsePlainText } from "./plain-text";
import { identifySource } from "./sources";

describe("Alexandria normalization", () => {
  it("normalizes text and preserves deterministic ordinals", () => {
    expect(
      normalizeBlocks([
        { text: " " },
        { text: " cafe\u0301\r\ntexto ", sourcePage: 2 },
      ]),
    ).toEqual([
      { reference: "1", ordinal: 0, body: "café\ntexto", sourcePage: 2 },
    ]);
  });
  it("rejects oversized units and invalid pages", () => {
    expect(() => normalizeBlocks([{ text: "a".repeat(32001) }])).toThrow();
    expect(() => normalizeBlocks([{ text: "a", sourcePage: 0 }])).toThrow();
  });
  it("splits batches without resetting ordinals", () => {
    const units = normalizeBlocks(
      Array.from({ length: 101 }, () => ({ text: "text" })),
    );
    const batches = [...unitBatches(units)];
    expect(batches.map((batch) => batch.length)).toEqual([50, 50, 1]);
    expect(batches.flat()).toEqual(units);
  });
  it("parses plain text paragraph boundaries", () => {
    expect(
      parsePlainText("\uFEFFFirst\r\n\r\nSecond").map((unit) => unit.body),
    ).toEqual(["First", "Second"]);
  });
  it("rejects unregistered origins and credentials", () => {
    expect(identifySource("https://www.vatican.va/test")?.id).toBe("vatican");
    expect(identifySource("https://vatican.va.example.com")).toBeUndefined();
    expect(identifySource("http://vatican.va")).toBeUndefined();
    expect(identifySource("https://user@vatican.va")).toBeUndefined();
  });
});
