import { describe, expect, it } from "vitest";
import { bibleDisplayText } from "./bible-display-text";

describe("bibleDisplayText", () => {
  it("removes standalone running headers and verse markers", () => {
    expect(
      bibleDisplayText({
        text: "A Bíblia de Jerusalém\n 3Era desprezado",
        sequence: 0,
        verse: 3,
        part: "",
      }),
    ).toBe("Era desprezado");
  });
  it("preserves continuation text and inline title mentions", () => {
    expect(
      bibleDisplayText({
        text: "\nA Bíblia de Jerusalém\n familiarizado com a enfermidade",
        sequence: 1,
        verse: 3,
        part: "",
      }),
    ).toBe("familiarizado com a enfermidade");
    expect(
      bibleDisplayText({
        text: "Uma edição da Bíblia de Jerusalém",
        sequence: 1,
        verse: 3,
        part: "",
      }),
    ).toBe("Uma edição da Bíblia de Jerusalém");
  });
});
