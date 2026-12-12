import postcss from "postcss";
import { transform } from "lightningcss";
import {
  collectRadiusTokens,
  resolveStableTokens,
} from "./smooth-corners/tokens.js";
import { hasEnhancement } from "./smooth-corners/idempotency.js";

const DEFAULTS = {
  auto: true,
  autoMinSize: 5,
  scale: 2, //1.715,
  rootFontSize: 16,
  vars: {},
};

const RADIUS = /^border(?:-[a-z]+)*-radius$/i;
const LENGTH = /^(\d*\.?\d+(?:e[+-]?\d+)?)([a-z]+|%)?$/i;
const KEYWORD = /^(inherit|initial|unset|revert|revert-layer)$/i;

const CORNERS = {
  "border-radius": "corner-shape",
  "border-top-left-radius": "corner-top-left-shape",
  "border-top-right-radius": "corner-top-right-shape",
  "border-bottom-left-radius": "corner-bottom-left-shape",
  "border-bottom-right-radius": "corner-bottom-right-shape",
  "border-start-start-radius": "corner-start-start-shape",
  "border-start-end-radius": "corner-start-end-shape",
  "border-end-start-radius": "corner-end-start-shape",
  "border-end-end-radius": "corner-end-end-shape",
};

const SIZE_PROPERTIES = new Set([
  "width",
  "height",
  "inline-size",
  "block-size",
]);

/**
 * Splits radius values while preserving nested CSS functions.
 */
function splitRadius(value) {
  const parts = [];
  let depth = 0;
  let token = "";
  let quote = null;

  const flush = () => {
    if (token.trim()) parts.push(token.trim());
    token = "";
  };

  for (let i = 0; i < value.length; i++) {
    const char = value[i];

    if (char === "\\") {
      token += char + (value[++i] ?? "");
      continue;
    }

    if (quote) {
      token += char;
      if (char === quote) quote = null;
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      token += char;
      continue;
    }

    if (char === "(") depth++;
    if (char === ")") depth--;

    if (depth === 0 && char === "/") {
      flush();
      parts.push("/");
      continue;
    }

    if (depth === 0 && /\s/.test(char)) {
      flush();
      continue;
    }

    token += char;
  }

  flush();

  return parts;
}

/**
 * Resolves variables for classification, never for output.
 */
function resolveVars(value, vars, depth = 0) {
  if (depth >= 8) return value;

  const next = value.replace(
    /var\(\s*(--[\w-]+)\s*\)/g,
    (original, name) => vars[name] ?? original,
  );

  return next === value ? value : resolveVars(next, vars, depth + 1);
}

function toPixels(value, options) {
  const match = value.match(LENGTH);

  if (!match) return undefined;

  const number = Number(match[1]);
  const unit = match[2]?.toLowerCase();

  if (number === 0) return 0;
  if (unit === "px") return number;
  if (unit === "rem") {
    return number * options.rootFontSize;
  }

  return undefined;
}

function isCircle(value) {
  if (/\binfinity\b/i.test(value)) return true;

  return splitRadius(value).some((part) => {
    const match = part.match(LENGTH);

    if (!match) return false;

    const number = Number(match[1]);
    const unit = match[2]?.toLowerCase();

    return (unit === "%" && number >= 50) || (unit === "px" && number >= 9999);
  });
}

function radiusPixels(value, options) {
  const values = splitRadius(value)
    .filter((part) => part !== "/")
    .map((part) => toPixels(part, options));

  if (!values.length || values.some((v) => v === undefined)) {
    return undefined;
  }

  return Math.max(...values);
}

function chooseShape(value, sizes, options) {
  const resolved = resolveVars(value, options.vars);

  if (KEYWORD.test(resolved)) return resolved;
  if (isCircle(resolved)) return "round";

  const pixels = radiusPixels(resolved, options);

  if (pixels !== undefined) {
    if (pixels < options.autoMinSize) return "round";

    const pill = sizes.some((size) => {
      const resolvedSize = resolveVars(size, options.vars);
      const dimension = toPixels(resolvedSize, options);

      return dimension !== undefined && pixels * options.scale * 2 > dimension;
    });

    if (pill) return "round";
  }

  return "squircle";
}

function scalePart(part, factor) {
  if (part === "/") return part;

  const match = part.match(LENGTH);

  if (match) {
    const number = Number(match[1]);
    const unit = match[2] ?? "";

    if (number === 0) return part;
    if (!unit) return null;

    return `${Math.round(number * factor * 1000) / 1000}${unit}`;
  }

  if (/^(var|calc|min|max|clamp)\(/i.test(part)) {
    return `calc(${part} * ${factor})`;
  }

  return null;
}

function scaleRadius(value, factor) {
  if (KEYWORD.test(value) || isCircle(value)) {
    return value;
  }

  const parts = splitRadius(value);
  const scaled = parts.map((part) => scalePart(part, factor));

  return scaled.some((part) => part === null) ? value : scaled.join(" ");
}

/**
 * Protects existing native corner-shape feature queries.
 */
function insideShapeSupports(rule) {
  let parent = rule.parent;

  while (parent) {
    if (
      parent.type === "atrule" &&
      parent.name === "supports" &&
      /\bcorner-shape\b/i.test(parent.params)
    ) {
      return true;
    }

    parent = parent.parent;
  }

  return false;
}

function isKeyframe(rule) {
  let parent = rule.parent;

  while (parent) {
    if (parent.type === "atrule" && /keyframes$/i.test(parent.name)) {
      return true;
    }

    parent = parent.parent;
  }

  return false;
}

/**
 * Collects direct declarations without entering nested rules.
 */
function getDeclarations(rule) {
  return (rule.nodes ?? []).filter((node) => node.type === "decl");
}

/**
 * Creates an enhancement rule without touching original declarations.
 */
function enhanceRule(rule, options) {
  if (insideShapeSupports(rule) || isKeyframe(rule)) {
    return;
  }

  const declarations = getDeclarations(rule);

  const explicitShape = declarations.some((decl) =>
    /^corner(?:-[a-z]+)*-shape$/i.test(decl.prop),
  );

  if (explicitShape || !options.auto) return;

  const sizes = declarations
    .filter((decl) => SIZE_PROPERTIES.has(decl.prop))
    .map((decl) => decl.value);

  const enhanced = postcss.rule({
    selector: rule.selector,
  });

  for (const decl of declarations) {
    if (!RADIUS.test(decl.prop)) continue;

    const shapeProperty = CORNERS[decl.prop];

    if (!shapeProperty) continue;

    const shape = chooseShape(decl.value, sizes, options);

    enhanced.append(
      postcss.decl({
        prop: shapeProperty,
        value: shape,
        important: decl.important,
      }),
    );

    if (shape !== "squircle") continue;

    const scaled = scaleRadius(decl.value, options.scale);

    if (scaled !== decl.value) {
      enhanced.append(decl.clone({ value: scaled }));
    }
  }

  if (!enhanced.nodes.length || hasEnhancement(rule, enhanced)) return;

  const supports = postcss.atRule({
    name: "supports",
    params: "(corner-shape: squircle)",
  });

  supports.append(enhanced);
  rule.after(supports);
}

/**
 * Applies progressive corner-shape enhancement to CSS.
 *
 * PostCSS handles structural mutations.
 * Lightning CSS handles final parsing and optimization.
 */
export default function smoothCorners(css, userOptions = {}) {
  const options = {
    ...DEFAULTS,
    ...userOptions,
    vars: { ...userOptions.vars },
  };

  if (!Number.isFinite(options.scale) || options.scale <= 0) {
    throw new TypeError("scale must be a positive number");
  }

  const root = postcss.parse(css);
  options.vars =
    userOptions.vars ?? resolveStableTokens(collectRadiusTokens([root]));

  // Snapshot original rules to avoid visiting generated rules.
  const rules = [];

  root.walkRules((rule) => {
    rules.push(rule);
  });

  for (const rule of rules) {
    enhanceRule(rule, options);
  }

  return root.toString();
}

/**
 * Compiles and minifies enhanced CSS.
 */
export function compileSmoothCorners(
  css,
  options = {},
  filename = "styles.css",
) {
  const enhanced = smoothCorners(css, options);

  return transform({
    filename,
    code: Buffer.from(enhanced),
    minify: true,
    errorRecovery: false,
  }).code.toString();
}
