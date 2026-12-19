import { randomUUID } from 'node:crypto';
import { createUser } from '@tests/factories/user.factory.js';
import { signIn } from '@tests/helpers/auth.js';
import {
  createTestApp,
  type TestApp,
  WEB_ORIGIN,
} from '@tests/helpers/test-app.js';

const MINUTE_MS = 60_000;

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * MINUTE_MS);
}

describe('Session lifecycle', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp({
      SESSION_IDLE_TTL_MINUTES: '30',
      SESSION_ABSOLUTE_TTL_HOURS: '24',
      SESSION_RENEWAL_THRESHOLD_MINUTES: '5',
    });
  });

  beforeEach(async () => {
    await t.reset();
  });

  afterAll(async () => {
    await t.close();
  });

  it('signs out: terminates the session and clears the cookie', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);

    const response = await t.http
      .delete('/api/v1/sessions/current')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', cookie)
      .expect(204);

    expect(String(response.headers['set-cookie'])).toMatch(/^sid=;/);
    const session = await t.prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
    });
    expect(session.terminatedAt).toBeInstanceOf(Date);
    await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('clears the cookie when the caller ends its own session by an upper-case id', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);

    const response = await t.http
      .delete(`/api/v1/sessions/${sessionId.toUpperCase()}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', cookie)
      .expect(204);

    expect(String(response.headers['set-cookie'])).toMatch(/^sid=;/);
  });

  it('terminates another session by id without touching the caller', async () => {
    const admin = await createUser(t.prisma);
    const other = await createUser(t.prisma);
    const adminSession = await signIn(t.http, admin.email);
    const otherSession = await signIn(t.http, other.email);

    const response = await t.http
      .delete(`/api/v1/sessions/${otherSession.sessionId}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', adminSession.cookie)
      .expect(204);

    expect(response.headers['set-cookie']).toBeUndefined();
    await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', otherSession.cookie)
      .expect(401);
    await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', adminSession.cookie)
      .expect(200);
  });

  it('keeps termination idempotent and reports unknown sessions', async () => {
    const user = await createUser(t.prisma);
    const caller = await signIn(t.http, user.email);
    const target = await signIn(t.http, user.email);

    for (let i = 0; i < 2; i += 1) {
      await t.http
        .delete(`/api/v1/sessions/${target.sessionId}`)
        .set('Origin', WEB_ORIGIN)
        .set('Cookie', caller.cookie)
        .expect(204);
    }

    const missing = await t.http
      .delete(`/api/v1/sessions/${randomUUID()}`)
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', caller.cookie)
      .expect(404);
    expect(missing.body.type).toBe('/problems/session-not-found');
  });

  it('expires a session after the idle timeout', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);

    await t.prisma.session.update({
      where: { id: sessionId },
      data: { lastSeenAt: minutesAgo(31) },
    });

    await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('expires a session at its absolute lifetime even when active', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);

    await t.prisma.session.update({
      where: { id: sessionId },
      data: { createdAt: minutesAgo(25 * 60), expiresAt: minutesAgo(1) },
    });

    await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('renews lastSeenAt only after the renewal threshold', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);
    const read = () =>
      t.prisma.session.findUniqueOrThrow({ where: { id: sessionId } });

    const fresh = await read();
    await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', cookie)
      .expect(200);
    expect((await read()).lastSeenAt).toEqual(fresh.lastSeenAt);

    const stale = minutesAgo(6);
    await t.prisma.session.update({
      where: { id: sessionId },
      data: { lastSeenAt: stale },
    });
    await t.http
      .get('/api/v1/sessions/current')
      .set('Cookie', cookie)
      .expect(200);
    expect((await read()).lastSeenAt.getTime()).toBeGreaterThan(
      stale.getTime(),
    );
  });

  it('stores only a hash of the session token', async () => {
    const user = await createUser(t.prisma);
    const { cookie, sessionId } = await signIn(t.http, user.email);
    const token = cookie.replace('sid=', '');

    const session = await t.prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
    });
    expect(session.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(session.tokenHash).not.toContain(token);
  });
});
