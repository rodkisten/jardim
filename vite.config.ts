import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import "./tooling/pwa-icons.mjs";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { rustrakBuildOptions } from "./tooling/rustrak.config.mjs";
import { VitePWA } from "vite-plugin-pwa";
import { lightningSmoothCornersPlugin } from "./tooling/smooth-corners-plugin";
import { ocrAssets } from "./tooling/ocr-assets";

const rustrakOptions = rustrakBuildOptions();
const uploadSourceMaps = Boolean(rustrakOptions);

export default defineConfig({
  worker: { format: "es" },
  root: fileURLToPath(new URL("./apps/web", import.meta.url)),

  worker: {
    format: "es",
  },

  plugins: [
    tailwindcss(),
    ocrAssets(),

    lightningSmoothCornersPlugin(),

    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.js",
      registerType: "prompt",
      injectRegister: false,

      injectManifest: {
        globPatterns: [
          "**/*.{js,css,html,svg,png,woff2,webmanifest,wasm}",
          "ocr/v7/*.traineddata.gz",
        ],
        globIgnores: [
          "**/github-symbol.worker-*.js",
          "**/parser.wasm32-wasip1-*.wasm",
          "**/downloads/**",
        ],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
      },

      manifest: {
        name: "Jardim",
        short_name: "Jardim",
        description: "Suas memórias, sempre com você",
        lang: "pt-BR",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#101113",
        theme_color: "#101113",

        icons: [
          {
            src: "/icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
    }),

    ...(rustrakOptions
      ? [
          sentryVitePlugin({
            ...rustrakOptions,

            sourcemaps: {
              delete: true,
            },
          }),
        ]
      : []),
  ],

  oxc: {
    jsx: {
      runtime: "automatic",
      importSource: "react",
    },
  },

  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)),
    },

    dedupe: ["react", "react-dom"],
  },

  build: {
    outDir: fileURLToPath(new URL("./dist/web", import.meta.url)),

    emptyOutDir: true,

    // CSS is optimized by compileSmoothCorners.
    cssMinify: false,

    sourcemap: uploadSourceMaps ? "hidden" : false,

    rolldownOptions: {
      onwarn(warning, warn) {
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        warn(warning);
      },
    },
  },

  server: {
    proxy: {
      "/v1": "http://localhost:8787",
      "/v2": "http://localhost:8787",
      "/auth": "http://localhost:8787",
      "/faith": "http://localhost:8787",
    },
  },
});
