import { fileURLToPath } from 'node:url';

export const isCI = Boolean(process.env['CI']);

export const ADMIN_STATE = fileURLToPath(
  new URL('.auth/admin.json', import.meta.url),
);

export const REPO_ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const COMPOSE_PROJECT = 'ump-e2e';

const WEB_PORT = 8180;
export const WEB_URL = `http://localhost:${WEB_PORT}`;

export const ADMIN_EMAIL = 'admin@example.com';
export const ADMIN_PASSWORD = 'E2eAdmin123!';
const USER_PASSWORD = 'E2eUser123!';

export const STACK_ENV: Record<string, string> = {
  POSTGRES_USER: 'ump',
  POSTGRES_PASSWORD: 'e2e-only',
  POSTGRES_DB: 'ump',
  SEED: 'true',
  SEED_ADMIN_EMAIL: ADMIN_EMAIL,
  SEED_ADMIN_PASSWORD: ADMIN_PASSWORD,
  SEED_USER_PASSWORD: USER_PASSWORD,
  WEB_PORT: String(WEB_PORT),
  AUTH_RATE_LIMIT_PER_MINUTE: '1000',
};
