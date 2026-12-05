import { defineConfig } from 'vitest/config';

/**
 * Integration tests talk to a real PostgreSQL database
 * (recruitment_platform_test — created automatically if missing).
 * Override with TEST_DATABASE_URL if your credentials differ.
 *
 * fileParallelism is disabled because every test file shares that one
 * database and resets its tables in beforeAll.
 */
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://recruit:recruit_dev_password@localhost:5432/recruitment_platform_test';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    fileParallelism: false,
    include: ['tests/**/*.test.ts'],
    // Must be set before src/config is imported (env validation happens at import time).
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
    },
  },
});
