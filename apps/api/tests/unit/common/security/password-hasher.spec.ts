import { PasswordHasher } from '@/common/security/password-hasher.js';

describe('PasswordHasher', () => {
  const hasher = new PasswordHasher();

  it('hashes with argon2id and verifies only the right password', async () => {
    const hash = await hasher.hash('Password123!');

    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await hasher.verify(hash, 'Password123!')).toBe(true);
    expect(await hasher.verify(hash, 'password123!')).toBe(false);
  });

  it('always fails the dummy check', async () => {
    expect(
      await hasher.verifyAgainstDummy('dummy-password-for-constant-time'),
    ).toBe(false);
    expect(await hasher.verifyAgainstDummy('anything')).toBe(false);
  });
});
