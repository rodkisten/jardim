import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import './tooling/pwa-icons.mjs';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';
const uploadSourceMaps = process.env.RUSTRAK_UPLOAD_SOURCEMAPS === '1';
const authToken = process.env.SENTRY_AUTH_TOKEN;
const clientId = process.env.CF_ACCESS_CLIENT_ID;
const clientSecret = process.env.CF_ACCESS_CLIENT_SECRET;

if (
  uploadSourceMaps &&
  (!authToken || !clientId || !clientSecret || !process.env.VITE_APP_RELEASE)
) {
  throw new Error('Missing Rustrak source map upload configuration');
}

export default defineConfig({
  root: fileURLToPath(new URL('./apps/web', import.meta.url)),
  plugins: [
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      registerType: 'prompt',
      injectRegister: false,
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,wasm}'],
        globIgnores: ['**/downloads/**'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
      },
      manifest: {
        name: 'Jardim',
        short_name: 'Jardim',
        description: 'Suas memórias, sempre com você',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#101113',
        theme_color: '#101113',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
    ...(uploadSourceMaps
      ? [
          sentryVitePlugin({
            url: 'https://errors.migos.club',
            org: 'rustrak',
            project: 'jardim',
            authToken,
            headers: {
              'CF-Access-Client-Id': clientId!,
              'CF-Access-Client-Secret': clientSecret!,
            },
            telemetry: false,
            release: { name: process.env.VITE_APP_RELEASE, create: false, finalize: false },
            sourcemaps: { filesToDeleteAfterUpload: ['**/*.map'] },
          }),
        ]
      : []),
  ],
  oxc: { jsx: { runtime: 'automatic', importSource: 'react' } },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./apps/web/src', import.meta.url)) },
    dedupe: ['react', 'react-dom'],
  },
  build: {
    outDir: fileURLToPath(new URL('./dist/web', import.meta.url)),
    emptyOutDir: true,
    sourcemap: uploadSourceMaps ? 'hidden' : false,
  },
  server: {
    proxy: {
      '/v1': 'http://localhost:8787',
      '/v2': 'http://localhost:8787',
      '/auth': 'http://localhost:8787',
      '/faith': 'http://localhost:8787',
    },
  },
});
