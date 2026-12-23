import assert from "node:assert/strict";
import test from "node:test";

import {
  parseCodeSymbols,
  supportsSymbolOutline,
} from "./github-symbol-parser.ts";

test("extracts function declarations", () => {
  const symbols = parseCodeSymbols("index.ts", "export function run() {}");

  assert.equal(symbols[0].name, "run");
  assert.equal(symbols[0].kind, "function");
});

test("extracts interfaces and type aliases", () => {
  const symbols = parseCodeSymbols(
    "types.ts",
    "interface User {}\ntype Id = string;",
  );

  assert.deepEqual(
    symbols.map((symbol) => symbol.kind),
    ["interface", "type"],
  );
});

test("extracts class methods", () => {
  const symbols = parseCodeSymbols(
    "service.ts",
    "class Service { execute() {} }",
  );

  assert.deepEqual(
    symbols.map((symbol) => symbol.name),
    ["Service", "execute"],
  );
});

test("extracts React components", () => {
  const symbols = parseCodeSymbols("App.tsx", "const App = () => <div />;");

  assert.equal(symbols[0].name, "App");
});

test("ignores declarations inside comments", () => {
  assert.deepEqual(parseCodeSymbols("index.ts", "// function fake() {}"), []);
});

test("preserves one-based line numbers", () => {
  const symbols = parseCodeSymbols(
    "index.ts",
    "\n\nfunction run() {\n return 1;\n}",
  );

  assert.equal(symbols[0].line, 3);
  assert.equal(symbols[0].endLine, 5);
});

test("handles incomplete source", () => {
  assert.doesNotThrow(() =>
    parseCodeSymbols("index.ts", "function unfinished("),
  );
});

test("rejects unsupported languages", () => {
  assert.equal(supportsSymbolOutline("main.rs"), false);

  assert.deepEqual(parseCodeSymbols("main.rs", "fn main() {}"), []);
});

test("supports modern JS and TS extensions", () => {
  for (const filename of [
    "a.ts",
    "a.tsx",
    "a.js",
    "a.jsx",
    "a.mts",
    "a.cts",
    "a.mjs",
    "a.cjs",
  ]) {
    assert.equal(supportsSymbolOutline(filename), true);
  }
});

test("classifies arrow functions as functions", () => {
  const symbols = parseCodeSymbols("index.ts", "const execute = () => 42;");

  assert.equal(symbols[0].kind, "function");
});

test("preserves lines after non-ASCII content", () => {
  const symbols = parseCodeSymbols(
    "index.ts",
    '// 🌻 Jardim\nconst value = "ação";\nfunction next() {}',
  );

  assert.equal(symbols.find((symbol) => symbol.name === "next")?.line, 3);
});

test("preserves CRLF line positions", () => {
  const symbols = parseCodeSymbols(
    "index.ts",
    "// comment\r\nfunction run() {}",
  );

  assert.equal(symbols[0].line, 2);
});
