import type { Plugin } from "vite";
import { collectRadiusTokens, resolveStableTokens } from "../scripts/smooth-corners/tokens.js";
import { compileSmoothCorners } from "../scripts/lightningcss-smooth-corners.js";

export function lightningSmoothCornersPlugin(): Plugin {
  return {
    name: "vite-lightningcss-smooth-corners",
    enforce: "post",
    apply: "build",

    generateBundle(_, bundle) {
      const sources = Object.entries(bundle).flatMap(([name, asset]) =>
        name.endsWith(".css") && asset.type === "asset"
          ? [Buffer.from(asset.source).toString()]
          : [],
      );
      const vars = resolveStableTokens(collectRadiusTokens(sources));
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (!fileName.endsWith(".css")) continue;
        if (asset.type !== "asset") continue;

        const source = Buffer.from(asset.source).toString();

        asset.source = compileSmoothCorners(
          source,
          {
            auto: true,
            autoMinSize: 3,
            scale: 2.2,
            rootFontSize: 16,
            vars,
          },
          fileName,
        );
      }
    },
  };
}

