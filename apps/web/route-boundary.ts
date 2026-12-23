import type { Plugin } from "vite";
import ts from "typescript-ast";

export function pruneBrowserRoutes(code: string): string {
  const source = ts.createSourceFile(
    "routes.tsx",
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const edits: { start: number; end: number; text: string }[] = [];
  function visit(node: ts.Node) {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      node.moduleSpecifier.text === "../../features/home/pages/Home"
    ) {
      const bindings = node.importClause?.namedBindings;
      if (
        bindings &&
        ts.isNamedImports(bindings) &&
        bindings.elements.length === 1 &&
        bindings.elements[0].name.text === "Home" &&
        !bindings.elements[0].propertyName &&
        !node.importClause?.name
      ) {
        edits.push({
          start: node.getStart(source),
          end: node.end,
          text: "const Home = () => null;",
        });
        return;
      }
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0]) &&
      node.arguments[0].text.startsWith("../../features/")
    ) {
      edits.push({
        start: node.getStart(source),
        end: node.end,
        text: 'Promise.reject(new Error("Client-only route import executed on SSR"))',
      });
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return edits
    .sort((a, b) => b.start - a.start)
    .reduce(
      (result, edit) =>
        result.slice(0, edit.start) + edit.text + result.slice(edit.end),
      code,
    );
}

// Keep route metadata and validators identical in both environments.
export function routeBoundary(): Plugin {
  return {
    name: "jardim-server-route-boundary",
    enforce: "pre",
    apply: "build",
    transform(code, id) {
      if (this.environment.name !== "ssr") return;
      const path = id.split("?")[0].replaceAll("\\", "/");
      if (
        !/\/apps\/web\/src\/react\/routes\/(journal|culture|system)\.tsx$/.test(
          path,
        )
      )
        return;
      const next = pruneBrowserRoutes(code);
      if (next === code) return;
      return { code: next, map: null };
    },
  };
}
