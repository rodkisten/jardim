import { expect, test } from "vitest";
import { originalOcrSnippet } from "../apps/api/src/image-ocr";

test("OCR excerpts preserve source accents, punctuation and case", () => {
  expect(
    originalOcrSnippet(
      "Memória visual. A sabedoria floresce no jardim.\nReconhecimento de imagens com precisão.",
      "memoria precisao",
    ),
  ).toBe(
    "Memória visual. A sabedoria floresce no jardim. Reconhecimento de imagens com precisão.",
  );
});

test("OCR excerpts find accented token prefixes beyond the opening words", () => {
  const prefix = Array.from({ length: 40 }, () => "texto").join(" ");
  const snippet = originalOcrSnippet(prefix + " (Atenção!) " + prefix, "atenc");
  expect(snippet).toContain("(Atenção!)");
  expect(snippet.startsWith("…")).toBe(true);
  expect(snippet.endsWith("…")).toBe(true);
  expect(snippet.split(" ")).toHaveLength(24);
});
