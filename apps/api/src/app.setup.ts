import { type INestApplication, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { SessionCookie } from './auth/session-cookie.js';
import { AppConfig } from './config/app-config.js';
import { setupSwagger } from './openapi/openapi.js';

export function configureRoutes(app: INestApplication): void {
  app.setGlobalPrefix('api', { exclude: ['health/{*path}'] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}

export function configureApp(
  app: NestExpressApplication,
): NestExpressApplication {
  const config = app.get(AppConfig);

  app.useLogger(app.get(Logger));
  if (config.get('TRUST_PROXY')) app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { upgradeInsecureRequests: null },
      },
    }),
  );
  app.use(cookieParser());
  app.use('/api', forbidCaching);
  configureRoutes(app);
  if (config.get('API_DOCS_ENABLED')) {
    setupSwagger(app, app.get(SessionCookie).name);
  }
  app.enableShutdownHooks();
  return app;
}

function forbidCaching(
  _request: Request,
  response: Response,
  next: NextFunction,
) {
  response.setHeader('Cache-Control', 'no-store');
  next();
}
