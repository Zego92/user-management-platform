import { defineConfig } from 'vitest/config';

// Unit tests: fast, no I/O, colocated with the code as *.spec.ts.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Wiring and thin HTTP adapters are verified by integration tests;
      // unit coverage targets services and domain logic.
      exclude: [
        'src/**/*.spec.ts',
        'src/main.ts',
        'src/**/*.module.ts',
        'src/**/*.controller.ts',
      ],
      reporter: ['text-summary', 'lcov'],
      thresholds: {
        lines: 85,
        functions: 85,
        branches: 85,
        statements: 85,
      },
    },
  },
});
