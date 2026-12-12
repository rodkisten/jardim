import postcss from "postcss";

/** Collect all radius definitions, including conditional theme overrides. */
export function collectRadiusTokens(sources) {
  const tokens = new Map();
  for (const source of sources) {
    const root = typeof source === "string" ? postcss.parse(source) : source;
    root.walkDecls(/^--radius(?:-|$)/, (decl) => {
      const values = tokens.get(decl.prop) ?? new Set();
      values.add(decl.value.trim());
      tokens.set(decl.prop, values);
    });
  }
  return tokens;
}

/** Only classify tokens with a single observed definition. */
export function resolveStableTokens(tokens) {
  return Object.fromEntries(
    [...tokens]
      .filter(([, values]) => values.size === 1)
      .map(([name, values]) => [name, [...values][0]]),
  );
}
