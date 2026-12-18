import { expect, PASSWORD, test, uniqueEmail } from '../fixtures.ts';

test.describe('sign-up and sign-in', () => {
  test('opens the sign-up page when there is no session', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL(/\/sign-up$/);
    await expect(
      page.getByRole('heading', { name: 'Create your account' }),
    ).toBeVisible();
  });

  test('switches between sign-up and sign-in', async ({ page }) => {
    await page.goto('/sign-up');

    await page.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

    await page.getByRole('link', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/\/sign-up$/);
  });

  test('checks the password confirmation before calling the API', async ({
    page,
  }) => {
    const signUpCalls: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/auth/signup'))
        signUpCalls.push(request.url());
    });
    await page.goto('/sign-up');

    await page.getByLabel('Email').fill(uniqueEmail());
    await page.getByLabel('First name').fill('Mismatch');
    await page.getByLabel('Last name').fill('Case');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Confirm password').fill(`${PASSWORD}x`);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page.getByText('Passwords do not match.')).toBeVisible();
    expect(signUpCalls).toEqual([]);
    await expect(page).toHaveURL(/\/sign-up$/);
  });

  test('signs up into the dashboard, keeps the session and logs out', async ({
    page,
  }) => {
    await page.goto('/sign-up');
    await page.getByLabel('Email').fill(uniqueEmail('signup'));
    await page.getByLabel('First name').fill('Grace');
    await page.getByLabel('Last name').fill('Hopper');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Confirm password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page).toHaveURL(/\/users$/);
    await expect(
      page.getByRole('heading', { name: 'Hello, Grace' }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Hello, Grace' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

    await page.goto('/users');
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test('signs in an existing user and rejects a wrong password', async ({
    page,
    admin,
  }) => {
    const user = await admin.createUser({ firstName: 'Linus' });
    await page.goto('/sign-in');

    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText(
      'Email or password is incorrect.',
    );

    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/users$/);
    await expect(
      page.getByRole('heading', { name: 'Hello, Linus' }),
    ).toBeVisible();
  });

  test('does not let an inactive user sign in', async ({ page, admin }) => {
    const user = await admin.createUser({ status: 'INACTIVE' });
    await page.goto('/sign-in');

    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('alert')).toHaveText(
      'Inactive users cannot create sessions.',
    );
    await expect(page).toHaveURL(/\/sign-in$/);
  });
});
