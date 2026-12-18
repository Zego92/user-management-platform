import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { inject, vi } from 'vitest';
import type { PrismaService } from '../../src/database/prisma.service.js';

export const WEB_ORIGIN = 'http://localhost:5173';

export interface TestApp {
  app: NestExpressApplication;
  http: TestAgent;
  prisma: PrismaService;
  reset: () => Promise<void>;
  close: () => Promise<void>;
}

const defaults: Record<string, string> = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  ALLOWED_ORIGINS: WEB_ORIGIN,
  API_DOCS_ENABLED: 'false',
  API_RATE_LIMIT_PER_MINUTE: '100000',
  AUTH_RATE_LIMIT_PER_MINUTE: '100000',
};

export async function createTestApp(
  env: Record<string, string> = {},
): Promise<TestApp> {
  const settings = { ...defaults, DATABASE_URL: inject('databaseUrl'), ...env };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  vi.resetModules();

  const { AppModule } = await import('../../src/app.module.js');
  const { configureApp } = await import('../../src/app.setup.js');
  const { PrismaService } =
    await import('../../src/database/prisma.service.js');

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bufferLogs: true,
  });
  configureApp(app);
  await app.init();

  const prisma = app.get(PrismaService);
  return {
    app,
    http: request(app.getHttpServer()),
    prisma,
    reset: async () => {
      await prisma.$executeRawUnsafe('TRUNCATE TABLE sessions, users CASCADE');
    },
    close: async () => {
      await app.close();
      vi.unstubAllEnvs();
    },
  };
}
