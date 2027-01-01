import { readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const directory = resolve(root, "apps/web/dist/server");

const source = resolve(directory, "wrangler.json");
const destination = resolve(directory, "wrangler.production.json");

const config = JSON.parse(await readFile(source, "utf8"));

const backend = config.services?.find(
  (service) => service.binding === "JARDIM_BACKEND",
);

if (backend?.service !== "jardim") {
  throw new Error("Invalid production backend binding");
}

if (!config.assets?.directory) {
  throw new Error("Missing frontend asset directory");
}

// Vite emits browser worker assets in both environments. Keep the actual
// browser WASM in static assets; never upload its identical server duplicate.
const browserAssets = resolve(directory, config.assets.directory, "assets");
const serverAssets = resolve(directory, "assets");
for (const file of await readdir(serverAssets)) {
  if (!/^ort-wasm-[\w.-]+\.wasm$/.test(file)) continue;
  const browser = await readFile(resolve(browserAssets, file));
  const server = await readFile(resolve(serverAssets, file));
  if (!browser.equals(server)) throw new Error("ONNX asset mismatch: " + file);
  await unlink(resolve(serverAssets, file));
  console.log("Retained browser-only ONNX asset:", file);
}

config.name = "jardim-frontend";
config.workers_dev = true;
config.preview_urls = false;
config.routes = [
  {
    pattern: "jardim.migos.club",
    custom_domain: true,
  },
];

config.observability = {
  enabled: true,
  traces: {
    enabled: true,
  },
};

config.upload_source_maps = true;

await writeFile(destination, JSON.stringify(config, null, 2) + "\n");

console.log("Frontend:", config.name);
console.log("Backend:", backend.service);
console.log("Assets:", config.assets.directory);
console.log("Public domain: jardim.migos.club");
console.log("PASS: production frontend configuration");
