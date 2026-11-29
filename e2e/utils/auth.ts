import { createChunks } from '@supabase/ssr';
import { expect, type BrowserContext, type Page } from '@playwright/test';
import { browserJson } from './browser-api';
import type { TestUser } from './create-user';

async function submitAuth(page: Page, user: TestUser, path: string, endpoint: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  const response = page.waitForResponse(item =>
    new URL(item.url()).pathname === endpoint && item.request().method() === 'POST');
  await page.locator('button[type="submit"]').click();
  expect((await response).status()).toBe(200);
}

export async function signUp(page: Page, user: TestUser) {
  await submitAuth(page, user, '/signup', '/api/auth/sign-up');
  await page.waitForURL(/\/(dashboard|pricing)|[?&]status=/, { timeout: 30000 });
}

export async function signIn(page: Page, user: TestUser) {
  await submitAuth(page, user, '/signin', '/api/auth/sign-in/password');
  await expect(page).toHaveURL(/\/dashboard(?:[/?#]|$)/, { timeout: 30000 });
  await expectSession(page, true);
}

export async function fetchUserStatus(page: Page) {
  return browserJson(page, '/api/user/status');
}

export async function expectSession(page: Page, authenticated: boolean) {
  await expect.poll(async () => {
    const status = await fetchUserStatus(page);
    return { ok: status.ok, authenticated: status.body?.authenticated };
  }, { timeout: 10000 }).toEqual({ ok: true, authenticated });
}

export async function signOut(page: Page) {
  const response = await browserJson(page, '/api/auth/sign-out', { method: 'POST' });
  expect(response.status).toBe(200);
  await expectSession(page, false);
}

// Session values stay in memory; callers must disable trace, video and screenshots.
export async function expectRefreshedSession(page: Page, context: BrowserContext) {
  const cookies = await context.cookies();
  const authCookies = cookies.filter(cookie => /^sb-.+-auth-token(?:\.\d+)?$/.test(cookie.name));
  expect(authCookies.length > 0).toBe(true);
  const key = authCookies[0].name.replace(/\.\d+$/, '');
  const chunks = authCookies
    .filter(cookie => cookie.name === key || cookie.name.startsWith(`${key}.`))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const encoded = chunks.map(cookie => cookie.value).join('');
  expect(encoded.startsWith('base64-')).toBe(true);
  const session = JSON.parse(Buffer.from(encoded.slice(7), 'base64url').toString('utf8'));
  expect(typeof session.refresh_token === 'string' && session.refresh_token.length > 0).toBe(true);
  session.expires_at = 1;
  const expired = `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`;
  await context.clearCookies({ name: new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.\\d+)?$`) });
  await context.addCookies(createChunks(key, expired).map(chunk => ({
    ...chunks[0], name: chunk.name, value: chunk.value,
  })));

  const response = await page.goto('/dashboard');
  expect(response?.status()).toBe(200);
  const setCookie = (await response!.headersArray()).some(header =>
    header.name.toLowerCase() === 'set-cookie' && header.value.startsWith(`${key}`));
  expect(setCookie).toBe(true);
  await expect(page).toHaveURL(/\/dashboard(?:[/?#]|$)/);
  await expectSession(page, true);
}
