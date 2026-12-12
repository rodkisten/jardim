import { describe, expect, it } from "vitest";
import { catechismReference, applyCatechismReferences } from "./catechism";

describe("Catechism references", () => {
  it("recognizes explicit paragraph numbers", () => {
    expect(catechismReference("2052. Texto")).toBe("§2052");
    expect(catechismReference("§ 2865. Texto")).toBe("§2865");
  });
  it("ignores index ranges and out-of-range numbers", () => {
    for (const body of ["§2052-§2082", "ARTIGO 3", "2866. Texto", "0. Texto"]) {
      expect(catechismReference(body)).toBeUndefined();
    }
  });
  it("preserves body, ordinal and duplicate fallback", () => {
    const units = [
      { reference: "1", ordinal: 0, body: "2052. Texto" },
      { reference: "2", ordinal: 1, body: "2052. Outro" },
    ];
    expect(applyCatechismReferences(units)).toEqual([
      { ...units[0], reference: "§2052" },
      units[1],
    ]);
  });
});

it("preserves heading hierarchy and canonical paragraph references", () => {
  const bodies = [
    "PRIMEIRA PARTE",
    "CAPÍTULO I",
    "ARTIGO 1",
    "42. Texto",
    "ARTIGO 2",
  ];
  const units = bodies.map((body, ordinal) => ({
    body,
    ordinal,
    reference: String(ordinal),
  }));
  expect(applyCatechismReferences(units).map((unit) => unit.reference)).toEqual(
    [
      "PRIMEIRA PARTE",
      "PRIMEIRA PARTE / CAPÍTULO I",
      "PRIMEIRA PARTE / CAPÍTULO I / ARTIGO 1",
      "§42",
      "PRIMEIRA PARTE / CAPÍTULO I / ARTIGO 2",
    ],
  );
});
