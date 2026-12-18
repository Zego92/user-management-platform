import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  oxc: { decorator: { legacy: true, emitDecoratorMetadata: false } },
  test: {
    globals: true,
    root: './',
    include: ['tests/unit/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/generated/**',
        'src/main.ts',
        'src/app.setup.ts',
        'src/openapi/**',
        'src/**/*.module.ts',
        'src/**/*.controller.ts',
        'src/**/*.repository.ts',
        'src/**/*.decorator.ts',
        'src/**/dto/**',
        'src/database/**',
        'src/common/logging/**',
        'src/common/security/auth-rate-limit.ts',
        'src/config/app-config.ts',
        'src/auth/session-cookie.ts',
        'src/auth/auth-context.ts',
        'src/users/user.mapper.ts',
      ],
      reporter: ['text', 'text-summary', 'lcov'],
      skipFull: true,
      thresholds: {
        lines: 85,
        functions: 85,
        branches: 85,
        statements: 85,
      },
    },
  },
});
