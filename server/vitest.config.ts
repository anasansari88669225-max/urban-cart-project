import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 90_000,
    globalSetup: ['tests/global-setup.ts'],
    setupFiles: ['tests/env.ts'],
    // Tests boot their own embedded PostgreSQL instance; parallel files would
    // fight over it, so run suites serially (tests within a file still parallelize).
    fileParallelism: false,
  },
});
