import type { INestApplication } from '@nestjs/common';

export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api', { exclude: ['health/{*path}'] });
  app.enableShutdownHooks();
  return app;
}
