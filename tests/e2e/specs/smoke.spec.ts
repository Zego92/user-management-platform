import { expect, test } from '@playwright/test';
import { API_URL } from '../env.ts';

test('web app renders the start page', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'Get started' }),
  ).toBeVisible();
});

test('api responds under /api', async ({ request }) => {
  const response = await request.get(`${API_URL}/api`);

  expect(response.ok()).toBe(true);
  expect(await response.text()).toBe('Hello World!');
});
