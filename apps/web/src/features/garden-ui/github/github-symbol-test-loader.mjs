import { registerHooks } from "node:module";

const modules = new Set(["./github-symbol-metrics", "./github-symbol-policy"]);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = context.parentURL ?? "";

    if (
      modules.has(specifier) &&
      parent.endsWith("/github-symbol-transport.ts")
    ) {
      return nextResolve(`${specifier}.ts`, context);
    }

    return nextResolve(specifier, context);
  },
});
