import type { OpenAPIObject } from '@nestjs/swagger';
import pg from 'pg';
import { inject } from 'vitest';
import { buildOpenApiDocument } from '@/openapi/openapi.js';
import { createUser } from '@tests/factories/user.factory.js';
import { signIn } from '@tests/helpers/auth.js';
import {
  createTestApp,
  type TestApp,
  WEB_ORIGIN,
} from '@tests/helpers/test-app.js';

type Operation = NonNullable<OpenAPIObject['paths'][string]['get']>;

describe('Platform', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  it('reports liveness and database readiness outside the API prefix', async () => {
    await t.http
      .get('/health/live')
      .expect(200, { status: 'ok', info: {}, error: {}, details: {} });

    const ready = await t.http.get('/health/ready').expect(200);
    expect(ready.body.info.database.status).toBe('up');
  });

  it('serves the API only under /api/v1', async () => {
    await t.http.get('/users').expect(404);
    await t.http.get('/api/users').expect(404);
    await t.http.get('/api/v1/users').expect(401);
  });

  it('answers errors as RFC 9457 problem details', async () => {
    const response = await t.http.get('/api/v1/users').expect(401);

    expect(response.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Unauthorized',
      status: 401,
      detail: 'Authentication required.',
      instance: '/api/v1/users',
    });
  });

  it('propagates a safe request id and generates one otherwise', async () => {
    const echoed = await t.http
      .get('/health/live')
      .set('X-Request-Id', 'trace-123');
    expect(echoed.headers['x-request-id']).toBe('trace-123');

    const generated = await t.http
      .get('/health/live')
      .set('X-Request-Id', 'bad id with spaces');
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('sends security headers and hides the framework', async () => {
    const response = await t.http.get('/health/live');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('reads and writes timestamps correctly when the database runs in another time zone', async () => {
    const admin = new pg.Client({ connectionString: inject('databaseUrl') });
    await admin.connect();
    const { rows } = await admin.query<{ name: string }>(
      'SELECT current_database() AS name',
    );
    const database = `"${rows[0]?.name}"`;
    await admin.query(
      `ALTER DATABASE ${database} SET timezone TO 'Europe/Berlin'`,
    );
    const berlin = await createTestApp();

    const storedCreatedAt = async (id: string) => {
      const stored = await admin.query<{ created_at: Date }>(
        'SELECT created_at FROM users WHERE id = $1',
        [id],
      );
      return stored.rows[0]?.created_at;
    };

    try {
      const byDatabase = await createUser(berlin.prisma);
      const read = await berlin.prisma.user.findUniqueOrThrow({
        where: { id: byDatabase.id },
      });
      expect(read.createdAt).toEqual(await storedCreatedAt(byDatabase.id));

      const written = new Date('2026-06-01T12:00:00.000Z');
      const byPrisma = await createUser(berlin.prisma, { createdAt: written });
      expect(await storedCreatedAt(byPrisma.id)).toEqual(written);
    } finally {
      await berlin.close();
      await admin.query(`ALTER DATABASE ${database} RESET timezone`);
      await admin.end();
    }
  });

  it('forbids caching of API responses', async () => {
    const user = await createUser(t.prisma);
    const { cookie } = await signIn(t.http, user.email);

    const signedIn = await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', cookie)
      .expect(200);
    const anonymous = await t.http.get('/api/v1/users').expect(401);

    expect(signedIn.headers['cache-control']).toBe('no-store');
    expect(anonymous.headers['cache-control']).toBe('no-store');
  });

  it('documents a problem details response for every error an operation returns', () => {
    const document = buildOpenApiDocument(t.app, 'sid');
    const operations = new Map<string, Operation>();
    for (const [path, item] of Object.entries(document.paths)) {
      if (!path.startsWith('/api/')) continue;
      for (const method of ['get', 'post', 'patch', 'delete'] as const) {
        const operation = item[method];
        if (operation)
          operations.set(`${method.toUpperCase()} ${path}`, operation);
      }
    }
    const errorsOf = (name: string) =>
      Object.keys(operations.get(name)?.responses ?? {})
        .filter((status) => Number(status) >= 400)
        .sort();

    for (const [name, operation] of operations) {
      for (const status of errorsOf(name)) {
        expect(operation.responses[status], `${name} ${status}`).toHaveProperty(
          ['content', 'application/problem+json'],
        );
      }
      expect(errorsOf(name), name).toEqual(
        expect.arrayContaining(['429', '500']),
      );
    }
    expect(errorsOf('PATCH /api/v1/users/{id}')).toEqual([
      '400',
      '401',
      '403',
      '404',
      '409',
      '422',
      '429',
      '500',
    ]);
    expect(
      operations.get('PATCH /api/v1/users/{id}')?.responses['400'],
    ).toHaveProperty([
      'content',
      'application/problem+json',
      'schema',
      'anyOf',
    ]);
    expect(errorsOf('POST /api/v1/sessions')).toEqual([
      '400',
      '401',
      '403',
      '429',
      '500',
    ]);
  });

  it('gives every documented operation a summary', () => {
    const document = buildOpenApiDocument(t.app, 'sid');
    const unnamed = Object.entries(document.paths).flatMap(([path, item]) =>
      (['get', 'post', 'patch', 'delete'] as const)
        .filter((method) => item[method] && !item[method]?.summary)
        .map((method) => `${method.toUpperCase()} ${path}`),
    );

    expect(unnamed).toEqual([]);
  });

  it('rejects state-changing requests from foreign origins', async () => {
    const response = await t.http
      .post('/api/v1/sessions')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@example.com', password: 'whatever1' })
      .expect(403);
    expect(response.body.detail).toBe('Request origin is not allowed.');

    await t.http
      .post('/api/v1/sessions')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ email: 'a@example.com', password: 'whatever1' })
      .expect(403);

    await t.http
      .post('/api/v1/sessions')
      .set('Origin', WEB_ORIGIN)
      .send({ email: 'a@example.com', password: 'whatever1' })
      .expect(401);
  });
});

describe('Platform rate limiting', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp({ AUTH_RATE_LIMIT_PER_MINUTE: '3' });
  });

  afterAll(async () => {
    await t.close();
  });

  it('limits sign-in attempts per client', async () => {
    const attempt = () =>
      t.http
        .post('/api/v1/sessions')
        .set('Origin', WEB_ORIGIN)
        .send({ email: 'nobody@example.com', password: 'whatever1' });

    for (let i = 0; i < 3; i += 1) await attempt().expect(401);
    const limited = await attempt().expect(429);
    expect(limited.body.title).toBe('Too Many Requests');

    await t.http.get('/health/live').expect(200);
  });
});
