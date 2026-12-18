import { faker } from '@faker-js/faker';
import { hash } from '@node-rs/argon2';
import type { PrismaService } from '../../src/database/prisma.service.js';
import type { User } from '../../src/generated/prisma/client.js';
import { UserStatus } from '../../src/generated/prisma/enums.js';

export const DEFAULT_PASSWORD = 'Password123!';

let defaultPasswordHash: Promise<string> | undefined;

export interface UserOverrides {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  status?: UserStatus;
  loginsCounter?: number;
  createdAt?: Date;
}

export async function createUser(
  prisma: PrismaService,
  overrides: UserOverrides = {},
): Promise<User> {
  const { password, ...fields } = overrides;
  defaultPasswordHash ??= hash(DEFAULT_PASSWORD);
  const passwordHash =
    password === undefined ? await defaultPasswordHash : await hash(password);

  return prisma.user.create({
    data: {
      email: faker.internet.email().toLowerCase(),
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      status: UserStatus.ACTIVE,
      ...fields,
      passwordHash,
    },
  });
}
