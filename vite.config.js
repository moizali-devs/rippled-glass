import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works from any folder of a host
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
