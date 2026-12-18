import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedSessions } from './seeds/sessions.seed.js';
import { seedUsers } from './seeds/users.seed.js';

const env = z
  .object({
    DATABASE_URL: z.url(),
    SEED_ADMIN_EMAIL: z.email().default('admin@example.com'),
    SEED_ADMIN_PASSWORD: z.string().min(8),
    SEED_USER_PASSWORD: z.string().min(8),
  })
  .parse(process.env);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});

try {
  const users = await seedUsers(prisma, {
    adminEmail: env.SEED_ADMIN_EMAIL.toLowerCase(),
    adminPassword: env.SEED_ADMIN_PASSWORD,
    userPassword: env.SEED_USER_PASSWORD,
  });
  const sessions = await seedSessions(
    prisma,
    env.SEED_ADMIN_EMAIL.toLowerCase(),
  );
  console.info(
    `Seed complete: ${users} users and ${sessions} sessions created.`,
  );
} finally {
  await prisma.$disconnect();
}
