import { defineConfig } from 'vitest/config';

// Integration tests: the real Nest app over HTTP (supertest) against a real
// PostgreSQL started once per run by Testcontainers. Requires a Docker daemon.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/integration/**/*.int-spec.ts'],
    globalSetup: ['test/helpers/postgres.global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
