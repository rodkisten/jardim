import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"
import { cloudflare } from "@cloudflare/vite-plugin"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import rsc from "@vitejs/plugin-rsc"
import tailwind from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
export default defineConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "@rodkisten/jardim-contracts/overview": fileURLToPath(
        new URL("../../packages/contracts/src/overview.ts", import.meta.url),
      ),
      ...Object.fromEntries(
        [
          "unified",
          "remark-parse",
          "remark-gfm",
          "remark-frontmatter",
          "remark-rehype",
          "rehype-sanitize",
          "rehype-stringify",
          "unist-util-visit",
          "@radix-ui/react-slot",
          "class-variance-authority",
          "clsx",
          "tailwind-merge",
          "zod",
          "lucide-react",
        ].map((name) => [
          name,
          fileURLToPath(new URL("./node_modules/" + name, import.meta.url)),
        ]),
      ),
    },
  },
  plugins: [
    tailwind(),
    cloudflare({
      viteEnvironment: { name: "ssr", childEnvironments: ["rsc"] },
    }),
    tanstackStart({ rsc: { enabled: true } }),
    rsc(),
    react(),
  ],
  environments: { rsc: { build: { outDir: "dist/server/rsc" } } },
})
