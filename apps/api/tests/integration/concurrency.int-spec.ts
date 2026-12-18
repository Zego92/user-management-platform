import pg from 'pg';
import { inject } from 'vitest';
import { UserStatus } from '@/generated/prisma/enums.js';
import { createUser, DEFAULT_PASSWORD } from '@tests/factories/user.factory.js';
import { signIn } from '@tests/helpers/auth.js';
import {
  createTestApp,
  type TestApp,
  WEB_ORIGIN,
} from '@tests/helpers/test-app.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Concurrency', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await t.reset();
  });

  afterAll(async () => {
    await t.close();
  });

  it('counts every one of many parallel logins exactly once', async () => {
    const user = await createUser(t.prisma);
    const attempts = 10;

    await Promise.all(
      Array.from({ length: attempts }, () => signIn(t.http, user.email)),
    );

    const stored = await t.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(stored.loginsCounter).toBe(attempts);
    expect(await t.prisma.session.count({ where: { userId: user.id } })).toBe(
      attempts,
    );
  });

  it('refuses a sign-in that waits on a concurrent deactivation', async () => {
    const user = await createUser(t.prisma, { loginsCounter: 3 });
    const deactivation = new pg.Client({
      connectionString: inject('databaseUrl'),
    });
    await deactivation.connect();

    try {
      await deactivation.query('BEGIN');
      await deactivation.query(
        `UPDATE users SET status = 'INACTIVE' WHERE id = $1`,
        [user.id],
      );

      const signInRequest = t.http
        .post('/api/v1/sessions')
        .set('Origin', WEB_ORIGIN)
        .send({ email: user.email, password: DEFAULT_PASSWORD })
        .then((response) => response);
      await sleep(500);

      await deactivation.query(
        'UPDATE sessions SET terminated_at = now() WHERE user_id = $1 AND terminated_at IS NULL',
        [user.id],
      );
      await deactivation.query('COMMIT');

      const response = await signInRequest;
      expect(response.status).toBe(403);
    } finally {
      await deactivation.end();
    }

    const stored = await t.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(stored).toMatchObject({
      status: UserStatus.INACTIVE,
      loginsCounter: 3,
    });
    expect(
      await t.prisma.session.count({
        where: { userId: user.id, terminatedAt: null },
      }),
    ).toBe(0);
  });
});
