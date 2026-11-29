import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths so the built site works on GitHub Pages (https://<user>.github.io/pitwall/).
  base: './',
  // the 3D views (three.js) are one big chunk, loaded only when a 3D view is chosen
  build: { chunkSizeWarningLimit: 700 },
  test: { include: ['tests/**/*.test.ts'] },
});
