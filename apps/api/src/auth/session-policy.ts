import type { Session } from '@/generated/prisma/client.js';

export interface SessionPolicySettings {
  idleTtlMs: number;
  absoluteTtlMs: number;
  renewalThresholdMs: number;
}

type SessionTimes = Pick<Session, 'lastSeenAt' | 'expiresAt' | 'terminatedAt'>;

export class SessionPolicy {
  constructor(private readonly settings: SessionPolicySettings) {}

  expiresAt(createdAt: Date): Date {
    return new Date(createdAt.getTime() + this.settings.absoluteTtlMs);
  }

  idleCutoff(now: Date): Date {
    return new Date(now.getTime() - this.settings.idleTtlMs);
  }

  renewalCutoff(now: Date): Date {
    return new Date(now.getTime() - this.settings.renewalThresholdMs);
  }

  isUsable(session: SessionTimes, now: Date): boolean {
    return (
      session.terminatedAt === null &&
      session.expiresAt.getTime() > now.getTime() &&
      session.lastSeenAt.getTime() > this.idleCutoff(now).getTime()
    );
  }

  shouldRenew(session: SessionTimes, now: Date): boolean {
    return session.lastSeenAt.getTime() <= this.renewalCutoff(now).getTime();
  }
}
