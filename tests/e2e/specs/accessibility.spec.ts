import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { ADMIN_STATE } from '../env.ts';
import { expect, test } from '../fixtures.ts';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoViolations(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((animation) => animation instanceof CSSTransition)
      .every((animation) => animation.playState === 'finished'),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_AA)
    .analyze();
  expect(
    violations.map(
      ({ id, nodes }) =>
        `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`WCAG 2.2 AA in the ${colorScheme} theme`, () => {
    test.use({ colorScheme });

    test('authentication pages, including validation errors', async ({
      page,
    }) => {
      await page.goto('/sign-up');
      await expect(
        page.getByRole('heading', { name: 'Create your account' }),
      ).toBeVisible();
      await expectNoViolations(page);

      await page.getByRole('button', { name: 'Sign up' }).click();
      await expect(page.getByText('Email is required.')).toBeVisible();
      await expectNoViolations(page);

      await page.goto('/sign-in');
      await expect(
        page.getByRole('heading', { name: 'Sign in' }),
      ).toBeVisible();
      await expectNoViolations(page);
    });

    test.describe('signed in', () => {
      test.use({ storageState: ADMIN_STATE });

      test('dashboard and its dialogs', async ({ page, admin }) => {
        const user = await admin.createUser({
          firstName: 'Axe',
          status: 'INACTIVE',
        });
        const name = `Axe ${user.lastName}`;
        await page.goto('/users');
        await expect(
          page.getByRole('heading', { name: 'Hello, Demo' }),
        ).toBeVisible();
        await expectNoViolations(page);

        await page.getByRole('button', { name: 'Add user' }).click();
        await expect(
          page.getByRole('dialog', { name: 'Add user' }),
        ).toBeVisible();
        await expectNoViolations(page);
        await page.keyboard.press('Escape');

        await page.getByRole('button', { name: `Edit ${name}` }).click();
        await expect(
          page.getByRole('dialog', { name: `Edit ${name}` }),
        ).toBeVisible();
        await expectNoViolations(page);
        await page.keyboard.press('Escape');

        await page.getByRole('button', { name: `Delete ${name}` }).click();
        await expect(
          page.getByRole('dialog', { name: `Delete ${name}?` }),
        ).toBeVisible();
        await expectNoViolations(page);
      });
    });
  });
}

test.describe('keyboard', () => {
  test('signs in with the keyboard alone', async ({ page, admin }) => {
    const user = await admin.createUser({ firstName: 'Keys' });
    await page.goto('/sign-in');

    await expect(page.getByLabel('Email')).toBeFocused();
    await page.keyboard.type(user.email);
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Password')).toBeFocused();
    await page.keyboard.type('Password123!');
    await page.keyboard.press('Enter');

    await expect(
      page.getByRole('heading', { name: 'Hello, Keys' }),
    ).toBeVisible();
  });

  test.describe('signed in', () => {
    test.use({ storageState: ADMIN_STATE });

    test('keeps focus inside dialogs and returns it on close', async ({
      page,
    }) => {
      await page.goto('/users');
      const addUser = page.getByRole('button', { name: 'Add user' });
      await addUser.focus();
      await page.keyboard.press('Enter');

      const dialog = page.getByRole('dialog', { name: 'Add user' });
      await expect(dialog.getByLabel('Email')).toBeFocused();
      for (let i = 0; i < 10; i += 1) {
        await page.keyboard.press('Tab');
        await expect(dialog.locator(':focus')).toHaveCount(1);
      }

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(addUser).toBeFocused();
    });
  });
});

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  async function expectNoHorizontalScroll(page: Page) {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }

  test('guest pages fit the screen', async ({ page }) => {
    for (const path of ['/sign-up', '/sign-in']) {
      await page.goto(path);
      await expect(
        page.getByRole('button', { name: /Sign (up|in)/ }),
      ).toBeVisible();
      await expectNoHorizontalScroll(page);
    }
  });

  test.describe('signed in', () => {
    test.use({ storageState: ADMIN_STATE });

    test('dashboard keeps row actions on screen', async ({ page }) => {
      await page.goto('/users');
      const firstRow = page
        .getByRole('table', { name: 'Users' })
        .locator('tbody tr')
        .first();

      await expect(
        firstRow.getByRole('button', { name: /^Edit / }),
      ).toBeInViewport();
      await expect(
        firstRow.getByRole('button', { name: /^Delete / }),
      ).toBeInViewport();
      await expectNoHorizontalScroll(page);
    });
  });
});
