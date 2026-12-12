import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Plugin } from "vite";

const require = createRequire(
  new URL("../apps/web/package.json", import.meta.url),
);
const files = {
  "LICENSE-tesseract.txt": "tesseract.js/LICENSE.md",
  "LICENSE-core.txt": "tesseract.js-core/LICENSE",
  "LICENSE-worker.txt": "tesseract.js/dist/worker.min.js.LICENSE.txt",
  "worker.min.js": "tesseract.js/dist/worker.min.js",
  "tesseract-core-lstm.wasm.js":
    "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "eng.traineddata.gz":
    "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "por.traineddata.gz":
    "@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz",
};

// These immutable, versioned assets are served from the application's own origin.
export function ocrAssets(): Plugin {
  const read = (file: keyof typeof files) =>
    readFileSync(require.resolve(files[file]));
  return {
    name: "jardim-ocr-assets",
    configureServer(server) {
      server.middlewares.use("/ocr/v7", (request, response, next) => {
        const file = request.url?.slice(1) as keyof typeof files;
        if (!Object.hasOwn(files, file)) return next();
        response.setHeader(
          "Content-Type",
          file.endsWith(".js")
            ? "application/javascript"
            : file.endsWith(".gz")
              ? "application/gzip"
              : "text/plain",
        );
        response.end(read(file));
      });
    },
    generateBundle() {
      for (const file of Object.keys(files) as (keyof typeof files)[])
        this.emitFile({
          type: "asset",
          fileName: "ocr/v7/" + file,
          source: read(file),
        });
    },
  };
}
