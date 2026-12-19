import { SessionPolicy } from '@/auth/session-policy.js';

const MINUTE = 60_000;
const now = new Date('2026-12-18T12:00:00.000Z');
const ago = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);
const ahead = (minutes: number) => new Date(now.getTime() + minutes * MINUTE);

const policy = new SessionPolicy({
  idleTtlMs: 30 * MINUTE,
  absoluteTtlMs: 24 * 60 * MINUTE,
  renewalThresholdMs: 5 * MINUTE,
});

const session = (
  overrides: Partial<{
    lastSeenAt: Date;
    expiresAt: Date;
    terminatedAt: Date | null;
  }> = {},
) => ({
  lastSeenAt: ago(1),
  expiresAt: ahead(60),
  terminatedAt: null,
  ...overrides,
});

describe('SessionPolicy', () => {
  it('expires a session after the absolute lifetime', () => {
    expect(policy.expiresAt(now)).toEqual(ahead(24 * 60));
  });

  it('puts the cutoffs one idle timeout and one renewal threshold before now', () => {
    expect(policy.idleCutoff(now)).toEqual(ago(30));
    expect(policy.renewalCutoff(now)).toEqual(ago(5));
  });

  it('accepts a live, recently used session', () => {
    expect(policy.isUsable(session(), now)).toBe(true);
  });

  it.each([
    ['terminated', session({ terminatedAt: ago(1) })],
    ['past its absolute expiry', session({ expiresAt: now })],
    ['idle for the whole idle timeout', session({ lastSeenAt: ago(30) })],
  ])('rejects a session that is %s', (_label, candidate) => {
    expect(policy.isUsable(candidate, now)).toBe(false);
  });

  it('renews only once the threshold has passed', () => {
    expect(policy.shouldRenew(session({ lastSeenAt: ago(4) }), now)).toBe(
      false,
    );
    expect(policy.shouldRenew(session({ lastSeenAt: ago(5) }), now)).toBe(true);
  });
});
