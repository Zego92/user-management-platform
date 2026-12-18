import { expect, test } from '@playwright/test';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from '../env.ts';

test('web app renders the start page', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'Get started' }),
  ).toBeVisible();
});

test('api behind nginx requires a session', async ({ request }) => {
  const response = await request.get('/api/v1/users');

  expect(response.status()).toBe(401);
  expect(response.headers()['content-type']).toContain(
    'application/problem+json',
  );
});

test('seeded admin signs in and sees the first page of users', async ({
  request,
}) => {
  const signIn = await request.post('/api/v1/sessions', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(signIn.status()).toBe(201);

  const users = await request.get('/api/v1/users');
  expect(users.ok()).toBe(true);
  expect(await users.json()).toMatchObject({
    page: 1,
    pageSize: 6,
    total: 36,
    totalPages: 6,
  });
});
