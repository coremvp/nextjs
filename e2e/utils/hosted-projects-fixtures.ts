import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';

export function hostedProjectsFixtures() {
  const base = process.env.TEST_BASE_URL;
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const database = process.env.DATABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !supabase || !database || !key || !publishableKey)
    throw new Error('Hosted Projects E2E requires app, Supabase and database settings.');

  const appUrl = new URL(base);
  const supabaseUrl = new URL(supabase);
  const dbUrl = new URL(database);
  const match = /^([a-z0-9]{20})\.supabase\.co$/.exec(supabaseUrl.hostname);
  const appHost = appUrl.hostname.toLowerCase().replace(/\.$/, '');
  if (appUrl.protocol !== 'https:' || !appHost || appHost === 'localhost' ||
      appHost.endsWith('.localhost') || /^[0-9.]+$/.test(appHost) || appHost.includes(':') ||
      supabaseUrl.protocol !== 'https:' || !match ||
      !['postgres:', 'postgresql:'].includes(dbUrl.protocol))
    throw new Error('Hosted Projects E2E requires HTTPS and matching hosted Supabase settings.');

  const ref = match[1];
  const username = decodeURIComponent(dbUrl.username);
  const direct = dbUrl.hostname === `db.${ref}.supabase.co` &&
    (username === 'postgres' || username === `postgres.${ref}`);
  const pooler = dbUrl.hostname.endsWith('.pooler.supabase.com') &&
    username === `postgres.${ref}`;
  if (!direct && !pooler)
    throw new Error('Hosted Projects E2E requires a database for the same Supabase project.');

  return {
    url: supabaseUrl.origin,
    publishableKey,
    admin: createClient(supabaseUrl.origin, key, {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    }),
    sql: postgres(database, { connect_timeout: 10, max: 1, prepare: false }),
  };
}
