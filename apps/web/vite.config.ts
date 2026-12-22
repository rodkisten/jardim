import { sentryVitePlugin } from "@sentry/vite-plugin";
import { rustrakBuildOptions } from "../../tooling/rustrak.config.mjs";
import { fileURLToPath } from "node:url";
import { lightningSmoothCornersPlugin } from "../../tooling/smooth-corners-plugin.ts";
import { defineConfig } from "vite";
import { bundleAudit } from "./bundle-audit.ts";
import { routeBoundary } from "./route-boundary.ts";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import rsc from "@vitejs/plugin-rsc";
import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
const rustrakOptions = rustrakBuildOptions();

export default defineConfig({
  worker: { format: "es" },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    dedupe: [
      "react",
      "react-dom",
      "@tanstack/react-router",
      "@tanstack/react-query",
    ],
  },
  build: {
    cssMinify: false,
    sourcemap: rustrakOptions ? "hidden" : false,
  },
  plugins: [
    routeBoundary(),
    bundleAudit(),
    tailwind(),
    lightningSmoothCornersPlugin(),
    cloudflare({
      viteEnvironment: { name: "ssr", childEnvironments: ["rsc"] },
    }),
    tanstackStart({ rsc: { enabled: true } }),
    rsc(),
    react(),
    ...(rustrakOptions
      ? [
          sentryVitePlugin({
            ...rustrakOptions,
            sourcemaps: {
              filesToDeleteAfterUpload: ["dist/client/**/*.map"],
            },
          }),
        ]
      : []),
  ],
  environments: { rsc: { build: { outDir: "dist/server/rsc" } } },
});
