import {
  access,
  cp,
  mkdir,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";
import { resolve, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const frontend = resolve(root, "apps/web/public");
const output = resolve(root, "dist/backend-assets");
const compatibility = resolve(root, "dist/web");

await mkdir(output, { recursive: true });

const publicAssets = [
  "icon.svg",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "manifest.webmanifest",
  "sw.js",
];

for (const name of publicAssets) {
  await cp(resolve(frontend, name), resolve(output, name));

  console.log("PUBLIC", name);
}

// Keep the existing OCR distribution byte-for-byte.
// Independent OCR generation is a separate build contract.
for (const name of ["ocr", "downloads"]) {
  const source = resolve(compatibility, name);

  await access(source);

  await cp(source, resolve(output, name), {
    recursive: true,
    force: true,
  });

  console.log("RESOURCE", name);
}

await cp(
  resolve(root, "packages/girassol/src/tokens.css"),
  resolve(output, "theme.css"),
);

for (const name of ["theme.js"]) {
  try {
    await access(resolve(compatibility, name));
    await cp(resolve(compatibility, name), resolve(output, name));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}

const inventory = [];

for (const name of await readdir(output, {
  recursive: true,
})) {
  if (!extname(name)) continue;

  const file = resolve(output, name);
  const bytes = await readFile(file);

  inventory.push({
    path: relative(output, file),
    bytes: bytes.length,
  });
}

inventory.sort((a, b) => a.path.localeCompare(b.path));

await writeFile(
  resolve(root, "dist/backend-assets.inventory.json"),
  JSON.stringify(inventory, null, 2) + "\n",
);

const total = inventory.reduce((sum, item) => sum + item.bytes, 0);

console.log("Files:", inventory.length);
console.log("Bytes:", total);
console.log("PASS: backend asset candidate");
