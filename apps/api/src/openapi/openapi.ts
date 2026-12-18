import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';

export function buildOpenApiDocument(
  app: INestApplication,
  sessionCookieName: string,
): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('User Management API')
    .setDescription('Back-office API for user and session management.')
    .setVersion('1.0')
    .addCookieAuth(sessionCookieName)
    .build();
  return SwaggerModule.createDocument(app, config);
}

export function setupSwagger(
  app: INestApplication,
  sessionCookieName: string,
): void {
  SwaggerModule.setup('api/docs', app, () =>
    buildOpenApiDocument(app, sessionCookieName),
  );
}
