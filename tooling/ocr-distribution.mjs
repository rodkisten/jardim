import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const require = createRequire(
  new URL("../apps/web/package.json", import.meta.url),
);

export const ocrFiles = Object.freeze({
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
});

export function readOcrAsset(name) {
  if (!Object.hasOwn(ocrFiles, name)) {
    throw new Error(`Unknown OCR asset: ${name}`);
  }

  return readFileSync(require.resolve(ocrFiles[name]));
}

export async function writeOcrDistribution(output) {
  const directory = resolve(output, "ocr/v7");

  await mkdir(directory, { recursive: true });

  for (const name of Object.keys(ocrFiles)) {
    const content = readOcrAsset(name);

    await writeFile(resolve(directory, name), content);

    console.log("OCR", name, content.length);
  }
}
