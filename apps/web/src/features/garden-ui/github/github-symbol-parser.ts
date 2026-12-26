import { parseSync } from "oxc-parser";

import type { CodeSymbol, SymbolKind } from "./github-symbol-types";

interface AstNode {
  type: string;
  start?: number;
  end?: number;
  id?: unknown;
  key?: unknown;
  init?: unknown;
  [key: string]: unknown;
}

const kinds = new Map<string, SymbolKind>([
  ["FunctionDeclaration", "function"],
  ["ClassDeclaration", "class"],
  ["TSInterfaceDeclaration", "interface"],
  ["TSTypeAliasDeclaration", "type"],
  ["VariableDeclarator", "variable"],
  ["MethodDefinition", "method"],
  ["TSMethodSignature", "method"],
  ["TSEnumDeclaration", "enum"],
]);

export function supportsSymbolOutline(filename: string): boolean {
  return /\.(?:[cm]?[jt]s|[jt]sx)$/i.test(filename);
}

function isNode(value: unknown): value is AstNode {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string"
  );
}

function readName(value: unknown): string | undefined {
  if (!isNode(value)) return undefined;

  if (value.type === "Identifier" && typeof value.name === "string") {
    return value.name;
  }

  return undefined;
}

function createLineIndex(contents: string): number[] {
  const offsets = [0];

  for (let index = 0; index < contents.length; index++) {
    const code = contents.charCodeAt(index);

    if (code === 13 && contents.charCodeAt(index + 1) === 10) {
      index++;
      offsets.push(index + 1);
    } else if (
      code === 10 ||
      code === 13 ||
      code === 0x2028 ||
      code === 0x2029
    ) {
      offsets.push(index + 1);
    }
  }

  return offsets;
}

function resolveLine(offsets: number[], position: number): number {
  let low = 0;
  let high = offsets.length;

  while (low < high) {
    const middle = (low + high) >>> 1;

    if (offsets[middle] <= position) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return Math.max(1, low);
}

function resolveKind(node: AstNode): SymbolKind | undefined {
  if (node.type === "VariableDeclarator" && isNode(node.init)) {
    if (
      node.init.type === "ArrowFunctionExpression" ||
      node.init.type === "FunctionExpression"
    ) {
      return "function";
    }

    if (node.init.type === "ClassExpression") {
      return "class";
    }
  }

  return kinds.get(node.type);
}

function readModuleName(node: AstNode): string | undefined {
  if (isNode(node.source) && typeof node.source.value === "string") {
    return node.source.value;
  }

  return readName(node.exported) ?? readName(node.local);
}

function readModuleKind(node: AstNode): SymbolKind | undefined {
  if (node.type === "ImportDeclaration") return "import";

  if (
    node.type === "ExportAllDeclaration" ||
    node.type === "ExportSpecifier" ||
    node.type === "ExportDefaultDeclaration" ||
    (node.type === "ExportNamedDeclaration" && isNode(node.source))
  ) {
    return "export";
  }

  return undefined;
}

function readSymbol(node: AstNode, offsets: number[]): CodeSymbol | undefined {
  const kind = readModuleKind(node) ?? resolveKind(node);
  const name =
    readName(node.id ?? node.key) ??
    readModuleName(node) ??
    (node.type === "ExportDefaultDeclaration" ? "default" : undefined);

  if (
    !kind ||
    !name ||
    typeof node.start !== "number" ||
    typeof node.end !== "number"
  ) {
    return undefined;
  }

  return {
    id: `${kind}:${name}:${node.start}`,
    name,
    kind,
    line: resolveLine(offsets, node.start),
    endLine: resolveLine(offsets, Math.max(node.start, node.end - 1)),
  };
}

function appendChildren(node: AstNode, stack: AstNode[]): void {
  const children: AstNode[] = [];

  for (const value of Object.values(node)) {
    if (isNode(value)) {
      children.push(value);
    } else if (Array.isArray(value)) {
      children.push(...value.filter(isNode));
    }
  }

  for (const child of children.reverse()) {
    stack.push(child);
  }
}

export function parseCodeSymbols(
  filename: string,
  contents: string,
): CodeSymbol[] {
  if (!supportsSymbolOutline(filename)) return [];

  let program: unknown;

  try {
    program = parseSync(filename, contents).program;
  } catch {
    return [];
  }

  if (!isNode(program)) return [];

  const offsets = createLineIndex(contents);
  const symbols: CodeSymbol[] = [];
  const stack: AstNode[] = [program];

  while (stack.length > 0) {
    const node = stack.pop();

    if (!node) continue;

    const symbol = readSymbol(node, offsets);

    if (symbol) symbols.push(symbol);

    appendChildren(node, stack);
  }

  return symbols.sort((left, right) => left.line - right.line);
}
