import { expectSession, expectRefreshedSession, signOut } from '../../utils/auth';
import { expect, test } from '@playwright/test';
import {
  establishProdUserSession,
  requireProdCredentials,
  requireProdSignupAdminEnv,
} from '../../utils/prod-nextjs';

// Forced session refresh handles credentials only in memory.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test.describe('Production Next.js - Auth', () => {
  test.beforeAll(() => {
    requireProdCredentials();
    requireProdSignupAdminEnv();
  });

  test('signs in, persists session, and signs out confirmed test user', async ({
    page,
    context,
  }) => {
    await establishProdUserSession(page);

    await expectSession(page, true);
    await page.reload();
    await expectSession(page, true);
    await expectRefreshedSession(page, context);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/(dashboard|docs)/);

    await signOut(page);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/signin(?:[/?#]|$)/);
  });
});
