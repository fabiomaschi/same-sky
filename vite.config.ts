import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative URLs, so the build works from any sub-path (e.g. GitHub Pages).
  base: './',
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
  test: { include: ['tests/**/*.test.ts'] },
});
