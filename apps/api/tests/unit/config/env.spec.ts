import { validateEnv } from '@/config/env.js';

describe('validateEnv', () => {
  it('applies defaults and parses typed values', () => {
    const env = validateEnv({
      DATABASE_URL: 'postgresql://u:p@db:5432/app',
      ALLOWED_ORIGINS: 'http://a.test, http://b.test,',
      COOKIE_SECURE: 'true',
      PORT: '4000',
    });

    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      COOKIE_SECURE: true,
      TRUST_PROXY: false,
      ALLOWED_ORIGINS: ['http://a.test', 'http://b.test'],
      SESSION_IDLE_TTL_MINUTES: 30,
      SESSION_ABSOLUTE_TTL_HOURS: 24,
      AUTH_RATE_LIMIT_PER_MINUTE: 10,
    });
  });

  it('refuses to start without a valid configuration', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: 'not a url', COOKIE_SECURE: 'yes' }),
    ).toThrow(
      /Invalid environment configuration[\s\S]*DATABASE_URL[\s\S]*COOKIE_SECURE/,
    );
  });
});
