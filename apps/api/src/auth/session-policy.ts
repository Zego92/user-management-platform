import type { Session } from '../generated/prisma/client.js';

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

  isUsable(session: SessionTimes, now: Date): boolean {
    return (
      session.terminatedAt === null &&
      session.expiresAt.getTime() > now.getTime() &&
      session.lastSeenAt.getTime() + this.settings.idleTtlMs > now.getTime()
    );
  }

  shouldRenew(session: SessionTimes, now: Date): boolean {
    return (
      now.getTime() - session.lastSeenAt.getTime() >=
      this.settings.renewalThresholdMs
    );
  }
}
