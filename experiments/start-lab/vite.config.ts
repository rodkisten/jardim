import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import rsc from "@vitejs/plugin-rsc";
import react from "@vitejs/plugin-react";
export default defineConfig({ plugins: [tanstackStart({ rsc: { enabled: true } }), rsc(), react()] });
