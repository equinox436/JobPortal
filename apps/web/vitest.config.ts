import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Vitest transforms TSX with esbuild — use the automatic JSX runtime
  // (same as Next.js/SWC) so tests don't need `import React`.
  esbuild: {
    jsx: 'automatic',
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
