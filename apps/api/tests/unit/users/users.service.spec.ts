import type { PasswordHasher } from '@/common/security/password-hasher.js';
import type { User } from '@/generated/prisma/client.js';
import { UserStatus } from '@/generated/prisma/enums.js';
import type { UsersRepository } from '@/users/users.repository.js';
import { UsersService } from '@/users/users.service.js';
import {
  EmptyUpdateError,
  SelfModificationError,
  UserNotFoundError,
} from '@/users/users.errors.js';

const user = (overrides: Partial<User> = {}): User => ({
  id: 'user-1',
  email: 'ada@example.com',
  passwordHash: 'hash',
  firstName: 'Ada',
  lastName: 'Lovelace',
  status: UserStatus.ACTIVE,
  loginsCounter: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

function setup(current: User | null = user()) {
  const repository = {
    findPage: vi.fn().mockResolvedValue({ items: [user()], total: 13 }),
    findById: vi.fn().mockResolvedValue(current),
    create: vi.fn().mockImplementation(async (data) => user(data)),
    update: vi.fn().mockImplementation(async (_id, changes) => user(changes)),
    delete: vi.fn().mockResolvedValue(undefined),
  };
  const passwords = { hash: vi.fn().mockResolvedValue('argon2-hash') };
  const service = new UsersService(
    repository as unknown as UsersRepository,
    passwords as unknown as PasswordHasher,
  );
  return { service, repository, passwords };
}

describe('UsersService', () => {
  it('translates a page number into an offset and reports page totals', async () => {
    const { service, repository } = setup();

    const page = await service.list(3, 6);

    expect(repository.findPage).toHaveBeenCalledWith(12, 6);
    expect(page).toMatchObject({
      page: 3,
      pageSize: 6,
      total: 13,
      totalPages: 3,
    });
  });

  it('fails with not-found for an unknown user', async () => {
    const { service } = setup(null);

    await expect(service.get('missing')).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
  });

  it('hashes the password and creates active users by default', async () => {
    const { service, repository } = setup();

    await service.create({
      email: 'new@example.com',
      password: 'Password123!',
      firstName: 'New',
      lastName: 'User',
    });

    expect(repository.create).toHaveBeenCalledWith({
      email: 'new@example.com',
      passwordHash: 'argon2-hash',
      firstName: 'New',
      lastName: 'User',
      status: UserStatus.ACTIVE,
    });
  });

  describe('update', () => {
    it('rejects an empty change set', async () => {
      const { service, repository } = setup();

      await expect(
        service.update('admin', 'user-1', {}),
      ).rejects.toBeInstanceOf(EmptyUpdateError);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('forbids deactivating your own account', async () => {
      const { service } = setup();

      await expect(
        service.update('user-1', 'user-1', { status: UserStatus.INACTIVE }),
      ).rejects.toBeInstanceOf(SelfModificationError);
    });

    it('requires an active user only when a name actually changes', async () => {
      const { service, repository } = setup();

      await service.update('admin', 'user-1', {
        firstName: 'Ada',
        status: UserStatus.INACTIVE,
      });
      expect(repository.update).toHaveBeenLastCalledWith(
        'user-1',
        { firstName: 'Ada', status: UserStatus.INACTIVE },
        { requireActive: false },
      );

      await service.update('admin', 'user-1', { lastName: 'Byron' });
      expect(repository.update).toHaveBeenLastCalledWith(
        'user-1',
        { lastName: 'Byron' },
        { requireActive: true },
      );
    });

    it('lets an inactive user change email and passes only that field', async () => {
      const { service, repository } = setup(
        user({ status: UserStatus.INACTIVE }),
      );

      await service.update('admin', 'user-1', { email: 'ada@new.example' });

      expect(repository.update).toHaveBeenCalledWith(
        'user-1',
        { email: 'ada@new.example' },
        { requireActive: false },
      );
    });

    it('fails with not-found before touching an unknown user', async () => {
      const { service, repository } = setup(null);

      await expect(
        service.update('admin', 'missing', { firstName: 'X' }),
      ).rejects.toBeInstanceOf(UserNotFoundError);
      expect(repository.update).not.toHaveBeenCalled();
    });
  });

  it('forbids deleting your own account and deletes others', async () => {
    const { service, repository } = setup();

    await expect(service.delete('user-1', 'user-1')).rejects.toBeInstanceOf(
      SelfModificationError,
    );
    await service.delete('admin', 'user-1');
    expect(repository.delete).toHaveBeenCalledWith('user-1');
  });
});
