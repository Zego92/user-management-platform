import { z } from 'zod';

const flag = z.enum(['true', 'false']).transform((value) => value === 'true');

const originList = z.string().transform((value) =>
  value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0),
);

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  DATABASE_URL: z.url(),
  ALLOWED_ORIGINS: originList.default([]),
  TRUST_PROXY: flag.default(false),
  COOKIE_SECURE: flag.default(false),
  API_DOCS_ENABLED: flag.default(true),
  SESSION_IDLE_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  SESSION_ABSOLUTE_TTL_HOURS: z.coerce.number().int().positive().default(24),
  SESSION_RENEWAL_THRESHOLD_MINUTES: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(5),
  API_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
