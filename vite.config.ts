import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import './tooling/pwa-icons.mjs';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';
import { transform } from 'lightningcss';
import smoothCorners from './scripts/lightningcss-smooth-corners.js';

function lightningSmoothCornersPlugin() {
  const visitor = smoothCorners({
    auto: true,
    autoMinSize: 5,
    props: /^--radius/,
  });

  return {
    name: 'vite-lightningcss-smooth-corners',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (fileName.endsWith('.css') && asset.type === 'asset') {
          const result = transform({
            filename: fileName,
            code: Buffer.from(asset.source),
            minify: true,
            errorRecovery: true,
            visitor,
          });

          const supportsBlock = visitor.flushSupports();
          let finalCss = result.code.toString();

          if (supportsBlock) {
            const minifiedSupports = transform({
              filename: fileName,
              code: Buffer.from(supportsBlock),
              minify: true,
              errorRecovery: true,
            });
            finalCss += minifiedSupports.code.toString();
          }

          asset.source = finalCss;
        }
      }
    },
  };
}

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
    lightningSmoothCornersPlugin(),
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
            sourcemaps: { delete: true },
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
    cssMinify: false,
    sourcemap: uploadSourceMaps ? 'hidden' : false,
    rolldownOptions: {
      onwarn(warning, warn) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
        warn(warning);
      },
    },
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