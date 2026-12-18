import {
  generateSessionToken,
  hashSessionToken,
} from '@/auth/session-token.js';

describe('session tokens', () => {
  it('generates 256-bit url-safe tokens that never repeat', () => {
    const tokens = new Set(Array.from({ length: 100 }, generateSessionToken));

    expect(tokens.size).toBe(100);
    for (const token of tokens) expect(token).toMatch(/^[\w-]{43}$/);
  });

  it('hashes deterministically to a sha-256 hex digest', () => {
    const hash = hashSessionToken('token');

    expect(hash).toBe(hashSessionToken('token'));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken('other')).not.toBe(hash);
  });
});
