import type { Page } from '@playwright/test';
import { ADMIN_STATE, WEB_URL } from '../env.ts';
import { expect, PASSWORD, test, uniqueEmail } from '../fixtures.ts';

test.use({ storageState: ADMIN_STATE });

const rows = (page: Page) =>
  page.getByRole('table', { name: 'Users' }).locator('tbody tr');

test.describe('user management dashboard', () => {
  test('lists six users per page and pages through them', async ({ page }) => {
    await page.goto('/users');
    await expect(
      page.getByRole('heading', { name: 'Hello, Demo' }),
    ).toBeVisible();
    await expect(rows(page)).toHaveCount(6);
    await expect(page.getByText(/^Showing 1–6 of \d+$/)).toBeVisible();

    await page.getByRole('button', { name: 'Go to page 2' }).click();
    await expect(page).toHaveURL(/\?page=2$/);
    await expect(page.getByText(/^Showing 7–12 of \d+$/)).toBeVisible();
    await expect(rows(page)).toHaveCount(6);

    await page.reload();
    await expect(page.getByText(/^Showing 7–12 of \d+$/)).toBeVisible();
  });

  test('creates a user that can then sign in', async ({ page, browser }) => {
    const email = uniqueEmail('created');
    await page.goto('/users');

    await page.getByRole('button', { name: 'Add user' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add user' });
    await dialog.getByLabel('Email').fill(email);
    await dialog.getByLabel('First name').fill('Created');
    await dialog.getByLabel('Last name').fill('Person');
    await dialog.getByLabel('Initial password').fill(PASSWORD);
    await dialog.getByRole('button', { name: 'Create user' }).click();

    await expect(page.getByText('Created Person was created.')).toBeVisible();
    await expect(rows(page).first()).toContainText(email);

    const guest = await browser.newContext({
      baseURL: WEB_URL,
      storageState: { cookies: [], origins: [] },
    });
    const guestPage = await guest.newPage();
    await guestPage.goto('/sign-in');
    await guestPage.getByLabel('Email').fill(email);
    await guestPage.getByLabel('Password').fill(PASSWORD);
    await guestPage.getByRole('button', { name: 'Sign in' }).click();
    await expect(
      guestPage.getByRole('heading', { name: 'Hello, Created' }),
    ).toBeVisible();
    await guest.close();
  });

  test('edits a user', async ({ page, admin }) => {
    const user = await admin.createUser({ firstName: 'Before' });
    await page.goto('/users');

    await page
      .getByRole('button', { name: `Edit Before ${user.lastName}` })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('First name').fill('After');
    await dialog.getByRole('button', { name: 'Save changes' }).click();

    await expect(
      page.getByText(`After ${user.lastName} was updated.`),
    ).toBeVisible();
    await expect(rows(page).first()).toContainText(`After ${user.lastName}`);
  });

  test('does not rename an inactive user', async ({ page, admin }) => {
    const user = await admin.createUser({
      firstName: 'Dormant',
      status: 'INACTIVE',
    });
    await page.goto('/users');

    await page
      .getByRole('button', { name: `Edit Dormant ${user.lastName}` })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('First name')).toBeDisabled();
    await expect(dialog.getByLabel('Last name')).toBeDisabled();
    await expect(
      dialog.getByText(/Inactive users cannot be renamed/),
    ).toBeVisible();
  });

  test('deletes a user after confirmation', async ({ page, admin }) => {
    const user = await admin.createUser({ firstName: 'Doomed' });
    const name = `Doomed ${user.lastName}`;
    await page.goto('/users');

    await page.getByRole('button', { name: `Delete ${name}` }).click();
    await page
      .getByRole('dialog', { name: `Delete ${name}?` })
      .getByRole('button', { name: 'Delete' })
      .click();

    await expect(page.getByText(`${name} was deleted.`)).toBeVisible();
    await expect(
      page.getByRole('button', { name: `Delete ${name}` }),
    ).toHaveCount(0);
  });
});
