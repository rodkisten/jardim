import test from "node:test";
import assert from "node:assert/strict";

import { parseCodeSymbols } from "./github-symbol-parser.ts";

test("module import exposes source", () => {
  const symbols = parseCodeSymbols("a.ts", 'import { x } from "./module";');

  assert.ok(
    symbols.some(
      (symbol) => symbol.kind === "import" && symbol.name === "./module",
    ),
  );
});

test("named export exposes exported identifier", () => {
  const symbols = parseCodeSymbols("a.ts", "const x = 1; export { x as y };");

  assert.ok(
    symbols.some((symbol) => symbol.kind === "export" && symbol.name === "y"),
  );
});

test("re-export exposes source", () => {
  const symbols = parseCodeSymbols("a.ts", 'export * from "./module";');

  assert.ok(
    symbols.some(
      (symbol) => symbol.kind === "export" && symbol.name === "./module",
    ),
  );
});

test("default export is navigable", () => {
  const symbols = parseCodeSymbols("a.ts", "export default function main() {}");

  assert.ok(
    symbols.some(
      (symbol) => symbol.kind === "export" && symbol.name === "default",
    ),
  );
});
