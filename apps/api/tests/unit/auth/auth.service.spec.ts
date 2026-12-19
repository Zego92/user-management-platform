import type { PasswordHasher } from '@/common/security/password-hasher.js';
import type { PrismaService } from '@/database/prisma.service.js';
import type { Session, User } from '@/generated/prisma/client.js';
import { UserStatus } from '@/generated/prisma/enums.js';
import type { UsersRepository } from '@/users/users.repository.js';
import {
  InactiveUserError,
  InvalidCredentialsError,
  SessionNotFoundError,
} from '@/auth/auth.errors.js';
import { AuthService } from '@/auth/auth.service.js';
import { SessionPolicy } from '@/auth/session-policy.js';
import { hashSessionToken } from '@/auth/session-token.js';
import type { SessionsRepository } from '@/auth/sessions.repository.js';

const MINUTE = 60_000;

const user = (overrides: Partial<User> = {}): User => ({
  id: 'user-1',
  email: 'ada@example.com',
  passwordHash: 'stored-hash',
  firstName: 'Ada',
  lastName: 'Lovelace',
  status: UserStatus.ACTIVE,
  loginsCounter: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const session = (overrides: Partial<Session> = {}): Session => ({
  id: 'session-1',
  userId: 'user-1',
  tokenHash: 'hash',
  createdAt: new Date(),
  lastSeenAt: new Date(),
  expiresAt: new Date(Date.now() + 60 * MINUTE),
  terminatedAt: null,
  ...overrides,
});

function setup() {
  const tx = { tx: true };
  const prisma = {
    $transaction: vi.fn(async (work: (db: unknown) => unknown) => work(tx)),
  };
  const users = {
    create: vi.fn(async (data: Partial<User>) => user(data)),
    findByEmail: vi.fn(),
    recordLoginIfActive: vi.fn(),
  };
  const sessions = {
    create: vi.fn(async (data: Partial<Session>) => session(data)),
    findById: vi.fn(),
    findByTokenHash: vi.fn(),
    renew: vi.fn().mockResolvedValue(true),
    terminate: vi.fn(),
  };
  const passwords = {
    hash: vi.fn().mockResolvedValue('new-hash'),
    verify: vi.fn(),
    verifyAgainstDummy: vi.fn().mockResolvedValue(false),
  };
  const policy = new SessionPolicy({
    idleTtlMs: 30 * MINUTE,
    absoluteTtlMs: 24 * 60 * MINUTE,
    renewalThresholdMs: 5 * MINUTE,
  });
  const service = new AuthService(
    prisma as unknown as PrismaService,
    users as unknown as UsersRepository,
    sessions as unknown as SessionsRepository,
    passwords as unknown as PasswordHasher,
    policy,
  );
  return { service, tx, users, sessions, passwords };
}

describe('AuthService', () => {
  it('signs up an active user with one counted login and a fresh session', async () => {
    const { service, tx, users, sessions } = setup();

    const issued = await service.signUp({
      email: 'ada@example.com',
      password: 'Password123!',
      firstName: 'Ada',
      lastName: 'Lovelace',
    });

    expect(users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        passwordHash: 'new-hash',
        status: UserStatus.ACTIVE,
        loginsCounter: 1,
      }),
      tx,
    );
    expect(sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ tokenHash: hashSessionToken(issued.token) }),
      tx,
    );
    expect(
      issued.session.expiresAt.getTime() - issued.session.createdAt.getTime(),
    ).toBe(24 * 60 * MINUTE);
  });

  it('runs a dummy password check for unknown emails and fails generically', async () => {
    const { service, users, passwords } = setup();
    users.findByEmail.mockResolvedValue(null);

    await expect(
      service.signIn({ email: 'ghost@example.com', password: 'whatever1' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(passwords.verifyAgainstDummy).toHaveBeenCalledWith('whatever1');
  });

  it('fails generically on a wrong password', async () => {
    const { service, users, passwords } = setup();
    users.findByEmail.mockResolvedValue(user());
    passwords.verify.mockResolvedValue(false);

    await expect(
      service.signIn({ email: 'ada@example.com', password: 'wrong' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(users.recordLoginIfActive).not.toHaveBeenCalled();
  });

  it('refuses inactive users and issues a session to active ones', async () => {
    const { service, users, passwords, sessions } = setup();
    users.findByEmail.mockResolvedValue(user());
    passwords.verify.mockResolvedValue(true);

    users.recordLoginIfActive.mockResolvedValueOnce(null);
    await expect(
      service.signIn({ email: 'ada@example.com', password: 'Password123!' }),
    ).rejects.toBeInstanceOf(InactiveUserError);
    expect(sessions.create).not.toHaveBeenCalled();

    users.recordLoginIfActive.mockResolvedValueOnce(user({ loginsCounter: 2 }));
    const issued = await service.signIn({
      email: 'ada@example.com',
      password: 'Password123!',
    });
    expect(issued.user.loginsCounter).toBe(2);
  });

  describe('authenticate', () => {
    it('rejects unknown tokens, inactive users and unusable sessions', async () => {
      const { service, sessions } = setup();

      sessions.findByTokenHash.mockResolvedValueOnce(null);
      expect(await service.authenticate('token')).toBeNull();

      sessions.findByTokenHash.mockResolvedValueOnce({
        ...session(),
        user: user({ status: UserStatus.INACTIVE }),
      });
      expect(await service.authenticate('token')).toBeNull();

      sessions.findByTokenHash.mockResolvedValueOnce({
        ...session({ terminatedAt: new Date() }),
        user: user(),
      });
      expect(await service.authenticate('token')).toBeNull();
    });

    it('looks the session up by token hash and renews stale activity', async () => {
      const { service, sessions } = setup();
      const stale = new Date(Date.now() - 10 * MINUTE);
      sessions.findByTokenHash.mockResolvedValue({
        ...session({ lastSeenAt: stale }),
        user: user(),
      });

      const auth = await service.authenticate('token');

      expect(sessions.findByTokenHash).toHaveBeenCalledWith(
        hashSessionToken('token'),
      );
      expect(sessions.renew).toHaveBeenCalledWith(
        'session-1',
        expect.any(Date),
        { idleCutoff: expect.any(Date), renewalCutoff: expect.any(Date) },
      );
      expect(auth?.session.lastSeenAt.getTime()).toBeGreaterThan(
        stale.getTime(),
      );
      expect(auth?.session).not.toHaveProperty('user');
    });

    it('does not write when the session was seen recently', async () => {
      const { service, sessions } = setup();
      sessions.findByTokenHash.mockResolvedValue({
        ...session(),
        user: user(),
      });

      expect(await service.authenticate('token')).not.toBeNull();
      expect(sessions.renew).not.toHaveBeenCalled();
    });

    it('rejects a stale session that ended before it could be renewed', async () => {
      const { service, sessions } = setup();
      sessions.findByTokenHash.mockResolvedValue({
        ...session({ lastSeenAt: new Date(Date.now() - 10 * MINUTE) }),
        user: user(),
      });
      sessions.renew.mockResolvedValue(false);
      sessions.findById.mockResolvedValueOnce(null);
      expect(await service.authenticate('token')).toBeNull();

      sessions.findById.mockResolvedValueOnce(
        session({ terminatedAt: new Date() }),
      );
      expect(await service.authenticate('token')).toBeNull();
    });

    it('accepts a session another request renewed first', async () => {
      const { service, sessions } = setup();
      sessions.findByTokenHash.mockResolvedValue({
        ...session({ lastSeenAt: new Date(Date.now() - 10 * MINUTE) }),
        user: user(),
      });
      sessions.renew.mockResolvedValue(false);
      const renewedElsewhere = session({ lastSeenAt: new Date() });
      sessions.findById.mockResolvedValue(renewedElsewhere);

      const auth = await service.authenticate('token');

      expect(auth?.session).toBe(renewedElsewhere);
      expect(auth?.user.id).toBe('user-1');
    });
  });

  it('terminates existing sessions and reports unknown ones', async () => {
    const { service, sessions } = setup();

    sessions.findById.mockResolvedValueOnce(null);
    await expect(service.terminate('missing')).rejects.toBeInstanceOf(
      SessionNotFoundError,
    );

    sessions.findById.mockResolvedValueOnce(session());
    await service.terminate('session-1');
    expect(sessions.terminate).toHaveBeenCalledWith(
      'session-1',
      expect.any(Date),
    );
  });
});
