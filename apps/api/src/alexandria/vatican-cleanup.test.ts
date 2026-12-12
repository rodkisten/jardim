import { describe, expect, it } from "vitest";
import { removeVaticanNavigation } from "./vatican-cleanup";

const units = (texts: string[]) =>
  texts.map((body, ordinal) => ({
    body,
    ordinal,
    reference: String(ordinal + 1),
  }));

describe("Vatican navigation cleanup", () => {
  it("removes duplicate trailing labels but preserves copyright", () => {
    const source = units([
      "Texto",
      "Copyright © Dicasterio",
      "A Santa Sé",
      "A Santa Sé",
    ]);
    expect(removeVaticanNavigation(source)).toEqual(source.slice(0, 2));
  });
  it("preserves isolated or interior labels", () => {
    const source = units(["A Santa Sé", "Texto", "A Santa Sé"]);
    expect(removeVaticanNavigation(source)).toEqual(source);
  });
});
