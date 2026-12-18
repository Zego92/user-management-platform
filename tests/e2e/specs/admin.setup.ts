import { expect, test as setup } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_STATE } from '../env.ts';

setup('sign in as the seeded admin', async ({ request }) => {
  const response = await request.post('/api/v1/sessions', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(response.status()).toBe(201);
  await request.storageState({ path: ADMIN_STATE });
});
