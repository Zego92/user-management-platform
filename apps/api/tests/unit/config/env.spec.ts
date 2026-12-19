import { validateEnv } from '@/config/env.js';

const required = { DATABASE_URL: 'postgresql://u:p@db:5432/app' };

describe('validateEnv', () => {
  it('applies secure defaults and parses typed values', () => {
    const env = validateEnv({
      ...required,
      ALLOWED_ORIGINS: 'http://a.test, http://b.test,',
      PORT: '4000',
    });

    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      COOKIE_SECURE: true,
      API_DOCS_ENABLED: false,
      TRUST_PROXY: false,
      ALLOWED_ORIGINS: ['http://a.test', 'http://b.test'],
      SESSION_IDLE_TTL_MINUTES: 30,
      SESSION_ABSOLUTE_TTL_HOURS: 24,
      AUTH_RATE_LIMIT_PER_MINUTE: 10,
    });
    expect(validateEnv({ ...required, COOKIE_SECURE: 'false' })).toMatchObject({
      COOKIE_SECURE: false,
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
