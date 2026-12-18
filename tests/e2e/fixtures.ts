import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { ADMIN_STATE, WEB_URL } from './env.ts';

export const PASSWORD = 'Password123!';

interface CreatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

interface NewUser {
  email?: string;
  firstName?: string;
  lastName?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export function uniqueEmail(prefix = 'e2e'): string {
  return `${prefix}-${randomUUID()}@example.com`;
}

function adminApi(context: APIRequestContext) {
  return {
    async createUser(fields: NewUser = {}): Promise<CreatedUser> {
      const response = await context.post('/api/v1/users', {
        data: {
          email: uniqueEmail(),
          firstName: 'Test',
          lastName: `User${Date.now()}`,
          password: PASSWORD,
          ...fields,
        },
      });
      expect(response.status()).toBe(201);
      return (await response.json()) as CreatedUser;
    },
  };
}

export const test = base.extend<{ admin: ReturnType<typeof adminApi> }>({
  admin: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({
      baseURL: WEB_URL,
      storageState: ADMIN_STATE,
      extraHTTPHeaders: { Origin: WEB_URL },
    });
    await use(adminApi(context));
    await context.dispose();
  },
});

export { expect };
