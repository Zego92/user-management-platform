import {
  generateSessionToken,
  hashSessionToken,
} from '../../src/auth/session-token.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { UserStatus } from '../../src/generated/prisma/enums.js';

const USERS_WITH_SESSIONS = 5;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function at(base: Date, offsetMs: number): Date {
  return new Date(base.getTime() + offsetMs);
}

function sessionsFor(userId: string, now: Date) {
  const activeSince = at(now, -10 * MINUTE_MS);
  const endedSince = at(now, -3 * DAY_MS);
  return [
    {
      userId,
      tokenHash: hashSessionToken(generateSessionToken()),
      createdAt: activeSince,
      lastSeenAt: at(now, -MINUTE_MS),
      expiresAt: at(activeSince, DAY_MS),
      terminatedAt: null,
    },
    {
      userId,
      tokenHash: hashSessionToken(generateSessionToken()),
      createdAt: endedSince,
      lastSeenAt: at(endedSince, HOUR_MS),
      expiresAt: at(endedSince, DAY_MS),
      terminatedAt: at(endedSince, 2 * HOUR_MS),
    },
  ];
}

export async function seedSessions(
  prisma: PrismaClient,
  adminEmail: string,
): Promise<number> {
  const candidates = await prisma.user.findMany({
    where: { status: UserStatus.ACTIVE, email: { not: adminEmail } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: USERS_WITH_SESSIONS,
    include: { _count: { select: { sessions: true } } },
  });

  const now = new Date();
  const data = candidates
    .filter((user) => user._count.sessions === 0)
    .flatMap((user) => sessionsFor(user.id, now));

  const { count } = await prisma.session.createMany({ data });
  return count;
}
