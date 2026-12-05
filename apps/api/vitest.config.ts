import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    // Must be set before src/config is imported (env validation happens at import time).
    env: {
      NODE_ENV: 'test',
    },
  },
});
