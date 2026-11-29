import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';

export function localUrl(name: string) {
  const value = process.env[name];
  if (!value || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(value).hostname)) {
    throw new Error(`Local E2E requires a loopback ${name}.`);
  }
  return value;
}

export function localSupabase() {
  const url = localUrl('NEXT_PUBLIC_SUPABASE_URL');
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error('Local E2E requires SUPABASE_SECRET_KEY.');
  return createClient(url, key, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
}

export function localDatabase() {
  return postgres(localUrl('DATABASE_URL'), {
    connect_timeout: 10, max: 1, prepare: false,
  });
}

export async function createConfirmedLocalUser(email: string, password: string) {
  const { data, error } = await localSupabase().auth.admin.createUser({
    email, password, email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error('Unable to create confirmed local E2E user.');
  }
  return data.user;
}
