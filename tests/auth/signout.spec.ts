import { expect, test } from '@playwright/test';
import { createTestUser } from '../../e2e/utils/create-user';
import { signUp, signIn, expectSession, expectRefreshedSession } from '../../e2e/utils/auth';

test('signs out through the account menu and denies the protected route', async ({ page }) => {
  const user = createTestUser();
  await signUp(page, user);
  await signIn(page, user);
  await page.getByRole('button', { name: `Open account menu for ${user.email}` }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/signin(?:[/?#]|$)/);
  await expectSession(page, false);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/signin(?:[/?#]|$)/);
});

// Session cookies contain credentials and must not enter test artifacts.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test.describe('session refresh', () => {

  test('preserves refreshed cookies and denies access after sign out', async ({ page, context }) => {
    const user = createTestUser();
    await signUp(page, user);
    await signIn(page, user);

    await expectRefreshedSession(page, context);

    await page.getByRole('button', { name: `Open account menu for ${user.email}` }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expectSession(page, false);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/signin(?:[/?#]|$)/);
  });
});
