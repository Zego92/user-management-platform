import { NestFactory } from '@nestjs/core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AppModule } from '../app.module.js';
import { configureRoutes } from '../app.setup.js';
import { buildOpenApiDocument } from './openapi.js';

const [output] = process.argv.slice(2);
if (!output) throw new Error('Usage: node dist/openapi/generate.js <output>');

const app = await NestFactory.create(AppModule, {
  preview: true,
  logger: false,
});
configureRoutes(app);
const document = buildOpenApiDocument(app, 'sid');
const target = resolve(output);
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
await app.close();
