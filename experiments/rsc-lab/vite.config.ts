import { cloudflare } from "@cloudflare/vite-plugin"
import react from "@vitejs/plugin-react"
import rsc from "@vitejs/plugin-rsc"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    react(),
    rsc({ serverHandler: false }),
    cloudflare({
      viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
    }),
  ],
  environments: {
    ssr: {
      build: {
        outDir: "./dist/rsc/ssr",
        rollupOptions: { input: { index: "./src/entry.ssr.tsx" } },
      },
      optimizeDeps: { entries: ["./src/entry.ssr.tsx"] },
    },
    client: {
      build: { rollupOptions: { input: { index: "./src/entry.browser.tsx" } } },
    },
  },
})
