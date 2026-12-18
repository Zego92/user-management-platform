import { faker } from '@faker-js/faker';
import { hash } from '@node-rs/argon2';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { UserStatus } from '../../src/generated/prisma/enums.js';

const SEED_USER_COUNT = 36;

const FAKER_SEED = 20261218;
const INACTIVE_EVERY = 3;
const FIRST_SIGNUP = new Date('2026-01-05T09:00:00.000Z');
const LATEST_SIGNUP = new Date('2026-12-01T09:00:00.000Z');

export interface SeedCredentials {
  adminEmail: string;
  adminPassword: string;
  userPassword: string;
}

function emailPart(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function generatedUser(index: number) {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const createdAt = faker.date.between({
    from: FIRST_SIGNUP,
    to: LATEST_SIGNUP,
  });
  return {
    email: `${emailPart(firstName)}.${emailPart(lastName)}.${index + 1}@example.com`,
    firstName,
    lastName,
    status:
      index % INACTIVE_EVERY === 1 ? UserStatus.INACTIVE : UserStatus.ACTIVE,
    loginsCounter: faker.number.int({ min: 0, max: 40 }),
    createdAt,
    updatedAt: faker.date.between({ from: createdAt, to: LATEST_SIGNUP }),
  };
}

export async function seedUsers(
  prisma: PrismaClient,
  credentials: SeedCredentials,
): Promise<number> {
  faker.seed(FAKER_SEED);
  const generated = Array.from({ length: SEED_USER_COUNT - 1 }, (_, index) =>
    generatedUser(index),
  );

  const users = await Promise.all([
    hash(credentials.adminPassword).then((passwordHash) => ({
      email: credentials.adminEmail,
      passwordHash,
      firstName: 'Demo',
      lastName: 'Admin',
      status: UserStatus.ACTIVE,
      loginsCounter: 0,
      createdAt: LATEST_SIGNUP,
      updatedAt: LATEST_SIGNUP,
    })),
    ...generated.map(async (user) => ({
      ...user,
      passwordHash: await hash(credentials.userPassword),
    })),
  ]);

  const { count } = await prisma.user.createMany({
    data: users,
    skipDuplicates: true,
  });
  return count;
}
