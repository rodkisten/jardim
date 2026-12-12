import { describe, expect, it } from "vitest";
import { scanScriptureReferences } from "../apps/web/src/features/faith/pages/scripture-scanner";

describe("scripture scanner", () => {
  it("preserves surrounding prose and punctuation", () => {
    const text = "Leia João 3,16 e também Mt 5:1-12.";
    const matches = scanScriptureReferences(text);
    expect(matches.map((match) => match.label)).toEqual([
      "João 3,16",
      "Mt 5:1-12",
    ]);
    for (const match of matches)
      expect(text.slice(match.start, match.end)).toBe(match.label);
  });

  it("recognizes numbered books and spaced ranges", () => {
    expect(
      scanScriptureReferences("1Cor 13,4 – 7").map((match) => match.label),
    ).toEqual(["1Cor 13,4 – 7"]);
  });

  it("rejects unknown books and reversed ranges", () => {
    expect(scanScriptureReferences("Hora 12:30; Jo 3:18-16")).toEqual([]);
  });

  it("recognizes standalone chapters without truncating invalid verses", () => {
    expect(
      scanScriptureReferences("Leia Romanos 8 e Mt 5.").map(
        (match) => match.label,
      ),
    ).toEqual(["Romanos 8", "Mt 5"]);
    expect(scanScriptureReferences("Jo 3:18-16")).toEqual([]);
  });

  it("uses primary psalm numbering without implicit conversion", () => {
    expect(
      scanScriptureReferences("Sl 23,1").map((match) => match.label),
    ).toEqual(["Sl 23,1"]);
    expect(scanScriptureReferences("Sl 151")).toEqual([]);
  });
});
