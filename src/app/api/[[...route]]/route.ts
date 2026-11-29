import { handle } from 'hono/vercel';

import { apiApp } from '@/api/app';
import { DATABASE_UNAVAILABLE_MESSAGE, hasSupabaseConfig } from '@/lib/supabase/config';
import { hasDatabaseConnection, withDatabaseRequest } from '@/lib/db/database';

export const runtime = 'nodejs';

const handleRequest = handle(apiApp);
const handler = (request: Request) => {
  const path = new URL(request.url).pathname;
  if (path !== '/api/health' && path !== '/api/search' && (!hasSupabaseConfig() || !hasDatabaseConnection())) {
    return Response.json({ message: DATABASE_UNAVAILABLE_MESSAGE, ok: false }, { status: 503 });
  }
  return withDatabaseRequest(() => handleRequest(request));
};

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const DELETE = handler;
