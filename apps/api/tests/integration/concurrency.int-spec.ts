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

  it('does not rename a user deactivated while the update waits', async () => {
    const admin = await createUser(t.prisma);
    const { cookie } = await signIn(t.http, admin.email);
    const user = await createUser(t.prisma, { firstName: 'Ada' });
    const rival = new pg.Client({ connectionString: inject('databaseUrl') });
    await rival.connect();

    try {
      await rival.query('BEGIN');
      await rival.query(
        `UPDATE users SET first_name = 'Bob', status = 'INACTIVE' WHERE id = $1`,
        [user.id],
      );

      const renameRequest = t.http
        .patch(`/api/v1/users/${user.id}`)
        .set('Origin', WEB_ORIGIN)
        .set('Cookie', cookie)
        .send({ firstName: 'Ada' })
        .then((response) => response);
      await sleep(500);
      await rival.query('COMMIT');

      const response = await renameRequest;
      expect(response.status).toBe(422);
      expect(response.body.type).toBe('/problems/inactive-user-name-change');
    } finally {
      await rival.end();
    }

    const stored = await t.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(stored).toMatchObject({
      firstName: 'Bob',
      status: UserStatus.INACTIVE,
    });
  });

  it('refuses a request whose session ends while it is being renewed', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);
    await t.prisma.session.update({
      where: { id: sessionId },
      data: { lastSeenAt: new Date(Date.now() - 10 * 60_000) },
    });
    const rival = new pg.Client({ connectionString: inject('databaseUrl') });
    await rival.connect();

    try {
      await rival.query('BEGIN');
      await rival.query(
        'UPDATE sessions SET terminated_at = now() WHERE id = $1',
        [sessionId],
      );

      const request = t.http
        .get('/api/v1/sessions/current')
        .set('Cookie', cookie)
        .then((response) => response);
      await sleep(500);
      await rival.query('COMMIT');

      expect((await request).status).toBe(401);
    } finally {
      await rival.end();
    }
  });

  it('keeps the newer renewal when two requests renew the same session', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);
    await t.prisma.session.update({
      where: { id: sessionId },
      data: { lastSeenAt: new Date(Date.now() - 10 * 60_000) },
    });
    const newer = new Date(Date.now() + 60_000);
    const rival = new pg.Client({ connectionString: inject('databaseUrl') });
    await rival.connect();

    try {
      await rival.query('BEGIN');
      await rival.query('UPDATE sessions SET last_seen_at = $2 WHERE id = $1', [
        sessionId,
        newer,
      ]);

      const request = t.http
        .get('/api/v1/sessions/current')
        .set('Cookie', cookie)
        .then((response) => response);
      await sleep(500);
      await rival.query('COMMIT');

      expect((await request).status).toBe(200);
    } finally {
      await rival.end();
    }

    const stored = await t.prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
    });
    expect(stored.lastSeenAt).toEqual(newer);
  });
});
