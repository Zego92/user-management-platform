import { randomUUID } from 'node:crypto';
import type { User } from '@/generated/prisma/client.js';
import { UserStatus } from '@/generated/prisma/enums.js';
import { createUser } from '@tests/factories/user.factory.js';
import { signIn } from '@tests/helpers/auth.js';
import {
  createTestApp,
  type TestApp,
  WEB_ORIGIN,
} from '@tests/helpers/test-app.js';

describe('User management', () => {
  let t: TestApp;
  let admin: User;
  let cookie: string;

  const send = (method: 'post' | 'patch' | 'delete', url: string) =>
    t.http[method](url).set('Origin', WEB_ORIGIN).set('Cookie', cookie);

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await t.reset();
    admin = await createUser(t.prisma, {
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });
    ({ cookie } = await signIn(t.http, admin.email));
  });

  afterAll(async () => {
    await t.close();
  });

  it('requires a session for every user endpoint', async () => {
    const id = randomUUID();
    await t.http.get('/api/v1/users').expect(401);
    await t.http.get(`/api/v1/users/${id}`).expect(401);
    await t.http
      .post('/api/v1/users')
      .set('Origin', WEB_ORIGIN)
      .send({})
      .expect(401);
    await t.http
      .patch(`/api/v1/users/${id}`)
      .set('Origin', WEB_ORIGIN)
      .send({})
      .expect(401);
    await t.http
      .delete(`/api/v1/users/${id}`)
      .set('Origin', WEB_ORIGIN)
      .expect(401);
  });

  describe('GET /api/v1/users', () => {
    it('pages by 6, newest first, with totals', async () => {
      for (let day = 1; day <= 12; day += 1) {
        await createUser(t.prisma, {
          createdAt: new Date(Date.UTC(2026, 5, day)),
        });
      }

      const first = await t.http
        .get('/api/v1/users')
        .set('Cookie', cookie)
        .expect(200);
      expect(first.body).toMatchObject({
        page: 1,
        pageSize: 6,
        total: 13,
        totalPages: 3,
      });
      expect(first.body.items).toHaveLength(6);
      const created = first.body.items.map((user: User) => user.createdAt);
      expect(created).toEqual([...created].sort((a, b) => b.localeCompare(a)));

      const last = await t.http
        .get('/api/v1/users?page=3')
        .set('Cookie', cookie)
        .expect(200);
      expect(last.body.items).toHaveLength(1);
      expect(last.body.items[0].id).toBe(admin.id);

      const beyond = await t.http
        .get('/api/v1/users?page=4')
        .set('Cookie', cookie)
        .expect(200);
      expect(beyond.body.items).toEqual([]);
    });

    it('rejects invalid paging parameters', async () => {
      await t.http
        .get('/api/v1/users?page=0')
        .set('Cookie', cookie)
        .expect(400);
      await t.http
        .get('/api/v1/users?pageSize=51')
        .set('Cookie', cookie)
        .expect(400);
      await t.http
        .get('/api/v1/users?page=abc')
        .set('Cookie', cookie)
        .expect(400);
      for (const page of ['1000001', '1e21']) {
        await t.http
          .get(`/api/v1/users?page=${page}`)
          .set('Cookie', cookie)
          .expect(400);
      }
    });

    it('never exposes password hashes', async () => {
      const response = await t.http
        .get('/api/v1/users')
        .set('Cookie', cookie)
        .expect(200);
      expect(JSON.stringify(response.body)).not.toContain('argon2');
    });
  });

  describe('GET /api/v1/users/:id', () => {
    it('returns one user, 404 for unknown and 400 for malformed ids', async () => {
      await t.http
        .get(`/api/v1/users/${admin.id}`)
        .set('Cookie', cookie)
        .expect(200);

      const missing = await t.http
        .get(`/api/v1/users/${randomUUID()}`)
        .set('Cookie', cookie)
        .expect(404);
      expect(missing.body.type).toBe('/problems/user-not-found');

      await t.http
        .get('/api/v1/users/not-a-uuid')
        .set('Cookie', cookie)
        .expect(400);
    });
  });

  describe('POST /api/v1/users', () => {
    it('creates a user with an initial password that can sign in', async () => {
      const response = await send('post', '/api/v1/users')
        .send({
          email: 'New.User@Example.com',
          password: 'Initial123!',
          firstName: 'New',
          lastName: 'User',
        })
        .expect(201);

      expect(response.body).toMatchObject({
        email: 'new.user@example.com',
        status: UserStatus.ACTIVE,
        loginsCounter: 0,
      });
      await signIn(t.http, 'new.user@example.com', 'Initial123!');
    });

    it('creates an inactive user on request and rejects duplicates', async () => {
      const body = {
        email: 'dup@example.com',
        password: 'Initial123!',
        firstName: 'Dup',
        lastName: 'User',
        status: UserStatus.INACTIVE,
      };
      const created = await send('post', '/api/v1/users')
        .send(body)
        .expect(201);
      expect(created.body.status).toBe(UserStatus.INACTIVE);

      await send('post', '/api/v1/users').send(body).expect(409);
    });
  });

  describe('PATCH /api/v1/users/:id', () => {
    it('updates fields and always moves updatedAt forward', async () => {
      const user = await createUser(t.prisma);

      const response = await send('patch', `/api/v1/users/${user.id}`)
        .send({ firstName: 'Renamed', email: 'renamed@example.com' })
        .expect(200);

      expect(response.body).toMatchObject({
        firstName: 'Renamed',
        email: 'renamed@example.com',
        createdAt: user.createdAt.toISOString(),
      });
      expect(new Date(response.body.updatedAt).getTime()).toBeGreaterThan(
        user.updatedAt.getTime(),
      );
    });

    it('refuses to change immutable or server-owned fields', async () => {
      const user = await createUser(t.prisma);

      for (const field of [
        'createdAt',
        'updatedAt',
        'loginsCounter',
        'id',
        'password',
      ]) {
        const response = await send('patch', `/api/v1/users/${user.id}`)
          .send({
            [field]: field === 'loginsCounter' ? 99 : '2020-01-01T00:00:00Z',
          })
          .expect(400);
        expect(response.body.errors[0].field).toBe(field);
      }
      const unchanged = await t.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(unchanged.createdAt).toEqual(user.createdAt);
    });

    it('rejects null instead of treating it as a missing field', async () => {
      const user = await createUser(t.prisma);

      for (const field of ['email', 'firstName', 'lastName', 'status']) {
        const response = await send('patch', `/api/v1/users/${user.id}`)
          .send({ [field]: null })
          .expect(400);
        expect(response.body.errors[0].field).toBe(field);
      }
    });

    it('rejects an empty update', async () => {
      const user = await createUser(t.prisma);
      const response = await send('patch', `/api/v1/users/${user.id}`)
        .send({})
        .expect(400);
      expect(response.body.type).toBe('/problems/empty-update');
    });

    it('does not rename an inactive user, even while activating', async () => {
      const user = await createUser(t.prisma, { status: UserStatus.INACTIVE });

      for (const body of [
        { firstName: 'Changed' },
        { lastName: 'Changed' },
        { firstName: 'Changed', status: UserStatus.ACTIVE },
      ]) {
        const response = await send('patch', `/api/v1/users/${user.id}`)
          .send(body)
          .expect(422);
        expect(response.body.type).toBe('/problems/inactive-user-name-change');
      }

      const stored = await t.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(stored).toMatchObject({
        firstName: user.firstName,
        status: UserStatus.INACTIVE,
      });
    });

    it('lets an inactive user be reactivated or edited without renaming', async () => {
      const user = await createUser(t.prisma, { status: UserStatus.INACTIVE });

      await send('patch', `/api/v1/users/${user.id}`)
        .send({
          firstName: user.firstName,
          email: 'still-inactive@example.com',
        })
        .expect(200);
      const activated = await send('patch', `/api/v1/users/${user.id}`)
        .send({ status: UserStatus.ACTIVE })
        .expect(200);
      expect(activated.body.status).toBe(UserStatus.ACTIVE);
    });

    it('deactivation ends every session of that user', async () => {
      const user = await createUser(t.prisma);
      const first = await signIn(t.http, user.email);
      const second = await signIn(t.http, user.email);

      await send('patch', `/api/v1/users/${user.id}`)
        .send({ status: UserStatus.INACTIVE })
        .expect(200);

      for (const session of [first, second]) {
        await t.http
          .get('/api/v1/sessions/current')
          .set('Cookie', session.cookie)
          .expect(401);
      }
      expect(
        await t.prisma.session.count({
          where: { userId: user.id, terminatedAt: null },
        }),
      ).toBe(0);
    });

    it('forbids deactivating yourself and rejects a taken email', async () => {
      const self = await send('patch', `/api/v1/users/${admin.id}`)
        .send({ status: UserStatus.INACTIVE })
        .expect(403);
      expect(self.body.type).toBe('/problems/self-modification-forbidden');

      const other = await createUser(t.prisma);
      await send('patch', `/api/v1/users/${other.id}`)
        .send({ email: admin.email })
        .expect(409);
      await send('patch', `/api/v1/users/${randomUUID()}`)
        .send({ firstName: 'X' })
        .expect(404);
    });
  });

  describe('DELETE /api/v1/users/:id', () => {
    it('removes the user together with their sessions', async () => {
      const user = await createUser(t.prisma);
      const { cookie: victimCookie } = await signIn(t.http, user.email);

      await send('delete', `/api/v1/users/${user.id}`).expect(204);

      await t.http
        .get(`/api/v1/users/${user.id}`)
        .set('Cookie', cookie)
        .expect(404);
      expect(await t.prisma.session.count({ where: { userId: user.id } })).toBe(
        0,
      );
      await t.http
        .get('/api/v1/sessions/current')
        .set('Cookie', victimCookie)
        .expect(401);
      await send('delete', `/api/v1/users/${user.id}`).expect(404);
    });

    it('forbids deleting yourself', async () => {
      await send('delete', `/api/v1/users/${admin.id}`).expect(403);
    });

    it('treats an upper-case id as the same user', async () => {
      const selfId = admin.id.toUpperCase();

      await send('patch', `/api/v1/users/${selfId}`)
        .send({ status: UserStatus.INACTIVE })
        .expect(403);
      await send('delete', `/api/v1/users/${selfId}`).expect(403);
      const response = await t.http
        .get(`/api/v1/users/${selfId}`)
        .set('Cookie', cookie)
        .expect(200);
      expect(response.body.id).toBe(admin.id);
    });
  });
});
