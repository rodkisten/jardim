import {fileURLToPath} from "node:url";
import {defineConfig} from "vite";
import {cloudflare} from "@cloudflare/vite-plugin";
import {tanstackStart} from "@tanstack/react-start/plugin/vite";
import rsc from "@vitejs/plugin-rsc";
import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
export default defineConfig({resolve:{alias:{"@":fileURLToPath(new URL("../web/src",import.meta.url))},dedupe:["react","react-dom","@tanstack/react-router","@tanstack/react-query"]},plugins:[tailwind(),cloudflare({viteEnvironment:{name:"ssr",childEnvironments:["rsc"]}}),tanstackStart({rsc:{enabled:true},router:{enableRouteGeneration:false}}),rsc(),react()],environments:{rsc:{build:{outDir:"dist/server/rsc"}}}});
