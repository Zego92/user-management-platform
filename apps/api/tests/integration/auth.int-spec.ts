import { UserStatus } from '@/generated/prisma/enums.js';
import { createUser, DEFAULT_PASSWORD } from '@tests/factories/user.factory.js';
import { sessionCookie, signIn } from '@tests/helpers/auth.js';
import {
  createTestApp,
  type TestApp,
  WEB_ORIGIN,
} from '@tests/helpers/test-app.js';

const signUpBody = {
  email: '  Grace.Hopper@Example.com ',
  password: 'Password123!',
  firstName: ' Grace ',
  lastName: 'Hopper',
};

describe('Sign-up and sign-in', () => {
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

  describe('POST /api/v1/auth/signup', () => {
    it('registers an active user, opens a session and sets an HttpOnly cookie', async () => {
      const response = await t.http
        .post('/api/v1/auth/signup')
        .set('Origin', WEB_ORIGIN)
        .send(signUpBody)
        .expect(201);

      expect(response.body.user).toMatchObject({
        email: 'grace.hopper@example.com',
        firstName: 'Grace',
        lastName: 'Hopper',
        status: UserStatus.ACTIVE,
        loginsCounter: 1,
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');
      expect(response.body.session.id).toEqual(expect.any(String));

      const setCookie = String(response.headers['set-cookie']);
      expect(setCookie).toMatch(/^sid=[\w-]{43};/);
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('SameSite=Strict');
      expect(setCookie).toContain('Path=/');

      const stored = await t.prisma.user.findUniqueOrThrow({
        where: { email: 'grace.hopper@example.com' },
      });
      expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('rejects a duplicate email regardless of case', async () => {
      await createUser(t.prisma, { email: 'grace.hopper@example.com' });

      const response = await t.http
        .post('/api/v1/auth/signup')
        .set('Origin', WEB_ORIGIN)
        .send(signUpBody)
        .expect(409);
      expect(response.body.type).toBe('/problems/email-already-taken');
    });

    it('validates input and reports every invalid field', async () => {
      const response = await t.http
        .post('/api/v1/auth/signup')
        .set('Origin', WEB_ORIGIN)
        .send({
          email: 'not-an-email',
          password: 'short',
          firstName: '',
          status: 'INACTIVE',
        })
        .expect(400);

      const fields = response.body.errors.map(
        (error: { field: string }) => error.field,
      );
      expect(fields).toEqual(
        expect.arrayContaining([
          'email',
          'password',
          'firstName',
          'lastName',
          'status',
        ]),
      );
    });
  });

  describe('POST /api/v1/sessions', () => {
    it('opens a session, counts the login and refreshes updatedAt', async () => {
      const user = await createUser(t.prisma, { loginsCounter: 4 });

      const response = await t.http
        .post('/api/v1/sessions')
        .set('Origin', WEB_ORIGIN)
        .send({ email: user.email.toUpperCase(), password: DEFAULT_PASSWORD })
        .expect(201);

      expect(response.body.user.loginsCounter).toBe(5);
      expect(new Date(response.body.user.updatedAt).getTime()).toBeGreaterThan(
        user.updatedAt.getTime(),
      );
      expect(response.body.user.createdAt).toBe(user.createdAt.toISOString());
      expect(sessionCookie(response.headers['set-cookie'])).toMatch(/^sid=/);
    });

    it('answers the same way for an unknown email and a wrong password', async () => {
      const user = await createUser(t.prisma);

      const wrongPassword = await t.http
        .post('/api/v1/sessions')
        .set('Origin', WEB_ORIGIN)
        .send({ email: user.email, password: 'wrong-password' })
        .expect(401);
      const unknownEmail = await t.http
        .post('/api/v1/sessions')
        .set('Origin', WEB_ORIGIN)
        .send({ email: 'ghost@example.com', password: 'wrong-password' })
        .expect(401);

      const { instance: _a, ...first } = wrongPassword.body;
      const { instance: _b, ...second } = unknownEmail.body;
      expect(first).toEqual(second);
      expect(first.type).toBe('/problems/invalid-credentials');
    });

    it('does not let an inactive user create a session', async () => {
      const user = await createUser(t.prisma, {
        status: UserStatus.INACTIVE,
        loginsCounter: 2,
      });

      const response = await t.http
        .post('/api/v1/sessions')
        .set('Origin', WEB_ORIGIN)
        .send({ email: user.email, password: DEFAULT_PASSWORD })
        .expect(403);

      expect(response.body.type).toBe('/problems/user-inactive');
      expect(response.headers['set-cookie']).toBeUndefined();
      const stored = await t.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(stored.loginsCounter).toBe(2);
      expect(await t.prisma.session.count({ where: { userId: user.id } })).toBe(
        0,
      );
    });
  });

  describe('GET /api/v1/sessions/current', () => {
    it('returns the signed-in user and session', async () => {
      const user = await createUser(t.prisma);
      const { cookie, sessionId } = await signIn(t.http, user.email);

      const response = await t.http
        .get('/api/v1/sessions/current')
        .set('Cookie', cookie)
        .expect(200);

      expect(response.body.user.id).toBe(user.id);
      expect(response.body.session.id).toBe(sessionId);
    });

    it('rejects a forged cookie and clears it', async () => {
      const response = await t.http
        .get('/api/v1/sessions/current')
        .set('Cookie', 'sid=forged-token')
        .expect(401);

      expect(String(response.headers['set-cookie'])).toMatch(/^sid=;/);
    });
  });
});
