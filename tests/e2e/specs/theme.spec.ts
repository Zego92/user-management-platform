import { expect, test } from '../fixtures.ts';

test.use({ colorScheme: 'light' });

test('keeps the chosen theme after the app is closed and reopened', async ({
  context,
  page,
}) => {
  await page.goto('/sign-in');
  await expect(page.locator('html')).toHaveClass(/light/);

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/sign-in');

  await expect(reopened.locator('html')).toHaveClass(/dark/);
  await expect(
    reopened.getByRole('button', { name: 'Switch to light theme' }),
  ).toBeVisible();
});
