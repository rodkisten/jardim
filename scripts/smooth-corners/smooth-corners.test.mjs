import assert from "node:assert/strict";
import { test } from "node:test";
import smoothCorners, {
  compileSmoothCorners,
} from "../lightningcss-smooth-corners.js";
import { collectRadiusTokens, resolveStableTokens } from "./tokens.js";

test("stable and conflicting tokens across assets", () => {
  const vars = resolveStableTokens(
    collectRadiusTokens([
      ":root { --radius-sm: 4px; --radius-lg: 12px }",
      ".dark { --radius-lg: 20px }",
    ]),
  );
  assert.deepEqual(vars, { "--radius-sm": "4px" });
});

test("small stable radius remains round", () => {
  const css = smoothCorners(
    ":root { --radius-sm: 4px } .a { border-radius: var(--radius-sm) }",
  );
  assert.match(css, /corner-shape:\s*round/);
  assert.doesNotMatch(css, /\* 1\.715/);
});

test("conflicting tokens retain runtime variables", () => {
  const css = smoothCorners(
    ":root { --radius-lg: 4px } .dark { --radius-lg: 20px } .a { border-radius: var(--radius-lg) }",
  );
  assert.match(css, /calc\(var\(--radius-lg\) \* 1\.715\)/);
});

test("raw transformation is idempotent", () => {
  const css = smoothCorners(".a { border-radius: 16px !important }");
  assert.equal(smoothCorners(css), css);
});

test("full radius remains round after compilation", () => {
  assert.match(
    compileSmoothCorners(".a { border-radius: calc(infinity * 1px) }"),
    /corner-shape:round/,
  );
});
