import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** The headers the real host sends, so `npm run preview` behaves like the published site. */
const productionHeaders = Object.fromEntries(
  readFileSync('public/_headers', 'utf8')
    .split(/\r?\n\r?\n/)[0]!
    .split(/\r?\n/)
    .slice(1)
    .map((line) => [line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]),
);

/** Cross-origin isolation gives the caption engine shared memory, and with it threads. */
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

/** Another copy of the project can run beside this one with its own OFFCUT_PORT. */
const port = Number(process.env.OFFCUT_PORT ?? 3003);

const HOST_FILE_LIMIT = 25 * 1024 ** 2;

/**
 * Cloudflare Pages refuses files over 25 MiB. The caption library references a graphics-card
 * runtime just over that size, which we never load, so it is dropped. Anything else fails the build.
 */
const hostLimit = (): Plugin => ({
  name: 'host-limit',
  apply: 'build',
  closeBundle() {
    for (const name of readdirSync('dist/assets')) {
      const path = `dist/assets/${name}`;
      if (name.includes('.asyncify')) rmSync(path);
      else if (statSync(path).size > HOST_FILE_LIMIT) throw new Error(`${path} is over the 25 MiB limit of Cloudflare Pages.`);
    }
  },
});

export default defineConfig({
  plugins: [
    react(),
    hostLimit(),
    VitePWA({
      // A new version waits until the app is next opened. Reloading would interrupt an edit.
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Offcut video editor',
        short_name: 'Offcut',
        description: 'Trim, split and caption short videos on your own computer.',
        theme_color: '#0B2D1B',
        background_color: '#0B2D1B',
        // The app is the editor. The id keeps copies installed when it lived at the root.
        id: '/',
        start_url: '/edit',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2}'],
        // Caption files are large, so they are fetched and kept only once someone asks for captions.
        globIgnores: ['**/caption.worker*', '**/ort-*', '**/transformers*'],
        maximumFileSizeToCacheInBytes: 3 << 20,
        // While a new version is going live, the host can still answer with the old one, or with the home page for a
        // file it does not have yet. A wrong answer would be kept for good, so refuse it and try again next visit.
        manifestTransforms: [
          (entries) => ({
            manifest: entries.map((entry) => ({
              ...entry,
              integrity: `sha256-${createHash('sha256').update(readFileSync(`dist/${entry.url}`)).digest('base64')}`,
            })),
          }),
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/(assets|sample)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'offcut-on-demand', expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
  server: { port, strictPort: true, headers: isolation, watch: { ignored: ['**/.tmp/**'] } },
  preview: { port, strictPort: true, headers: productionHeaders },
  worker: { format: 'es' },
  // Workers import these late; naming them stops the dev server reloading mid-session.
  optimizeDeps: { include: ['mediabunny', '@mediabunny/aac-encoder', '@huggingface/transformers'] },
  // The landing page and the editor are separate pages, so a visitor does not download the editor to read about it.
  build: { target: 'es2023', rolldownOptions: { input: ['index.html', 'edit.html'] } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
