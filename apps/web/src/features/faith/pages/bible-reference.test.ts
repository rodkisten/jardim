import { describe, expect, it } from "vitest";
import { parseBibleReference } from "./bible-reference";
const books = [
  "Jó",
  "João",
  "Romanos",
  "Gênesis",
  "1 Coríntios",
  "Salmos",
  "Atos dos Apóstolos",
];
describe("parseBibleReference", () => {
  it.each([
    ["Jo 3:16", "joao/3/16"],
    ["Jó 3:16", "jo/3/16"],
    ["Jo\u0301 3:16", "jo/3/16"],
    ["Romanos 8", "romanos/8"],
    ["Gn 1:1-5", "genesis/1/1-5"],
    ["1 Coríntios 13", "1-corintios/13"],
    ["Sl 23", "salmos/23"],
    ["At 2:1", "atos-dos-apostolos/2/1"],
  ])("parses %s", (input, path) => {
    expect(parseBibleReference(input, books)).toBe("/fe/biblia/" + path);
  });
  it.each(["Jo 0", "Jo 3:0", "Jo 3:5-2", "Unknown 3"])(
    "rejects %s",
    (input) => {
      expect(parseBibleReference(input, books)).toBeUndefined();
    },
  );
});
