import type { Plugin } from "vite";
import { ocrFiles, readOcrAsset } from "./ocr-distribution.mjs";

export function ocrAssets(): Plugin {
  return {
    name: "jardim-ocr-assets",

    configureServer(server) {
      server.middlewares.use("/ocr/v7", (request, response, next) => {
        const file = request.url?.slice(1) ?? "";

        if (!Object.hasOwn(ocrFiles, file)) {
          return next();
        }

        response.setHeader(
          "Content-Type",
          file.endsWith(".js")
            ? "application/javascript"
            : file.endsWith(".gz")
              ? "application/gzip"
              : "text/plain",
        );

        response.end(readOcrAsset(file));
      });
    },

    generateBundle() {
      for (const file of Object.keys(ocrFiles)) {
        this.emitFile({
          type: "asset",
          fileName: "ocr/v7/" + file,
          source: readOcrAsset(file),
        });
      }
    },
  };
}
