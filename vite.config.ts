import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Cross-origin isolation gives the caption engine shared memory, and with it threads.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  plugins: [react()],
  server: { port: 3003, strictPort: true, headers: isolation, watch: { ignored: ['**/.tmp/**'] } },
  preview: { port: 3003, strictPort: true, headers: isolation },
  worker: { format: 'es' },
  // Workers import these late; naming them stops the dev server reloading mid-session.
  optimizeDeps: { include: ['mediabunny', '@mediabunny/aac-encoder', '@huggingface/transformers'] },
  build: { target: 'es2023' },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
