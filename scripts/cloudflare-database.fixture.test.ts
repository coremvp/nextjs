import { expect, mock, test } from 'bun:test';

mock.module('server-only', () => ({}));
// Outside a request, Next.js refuses connection(); the helper calls it to render per request.
const nextServer = await import('next/server');
mock.module('next/server', () => ({ ...nextServer, connection: async () => {} }));
mock.module('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ env: {} }) }));
mock.module('@/api/app', () => ({ apiApp: {} }));
mock.module('hono/vercel', () => ({ handle: () => () => new Response('unexpected') }));
mock.module('@/services/user/service', () => ({ fetchAuthenticatedUserStatus: () => { throw new Error('must not access user'); } }));

test('Worker without a database binding fails closed', async () => {
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'Cloudflare-Workers' } });
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'example';
  try {
    const { GET } = await import('@/app/api/[[...route]]/route');
    const { getUserPurchaseStatus } = await import('@/lib/auth/server');
    const response = await GET(new Request('https://example.com/api/projects'));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ message: 'Connect your database to enable accounts.', ok: false });
    expect(await getUserPurchaseStatus()).toBeNull();
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
    else Reflect.deleteProperty(globalThis, 'navigator');
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});
