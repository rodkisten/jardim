export type SymbolKind =
  | "function"
  | "class"
  | "interface"
  | "type"
  | "variable"
  | "method"
  | "enum"
  | "import"
  | "export";

export interface CodeSymbol {
  id: string;
  name: string;
  kind: SymbolKind;
  line: number;
  endLine: number;
}
