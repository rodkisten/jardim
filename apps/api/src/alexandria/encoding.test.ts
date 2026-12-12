import { expect, it } from "vitest";
import { decodeSourceHtml } from "./encoding";

it("honors legacy meta charset and rejects invalid UTF-8", () => {
  const bytes = Uint8Array.from([
    ...new TextEncoder().encode('<meta charset="iso-8859-1">Ora'),
    231,
    227,
    111,
  ]);
  expect(decodeSourceHtml(bytes, null)).toContain("Oração");
  expect(() => decodeSourceHtml(bytes, "text/html; charset=utf-8")).toThrow();
});
