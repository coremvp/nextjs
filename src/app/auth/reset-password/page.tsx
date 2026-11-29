import { connection } from 'next/server';
import { DATABASE_UNAVAILABLE_MESSAGE } from '@/lib/supabase/config';
import { hasServerAccounts } from '@/lib/supabase/available.server';
import { ResetPasswordForm } from './reset-password-form';

export default async function ResetPasswordPage() {
  await connection();
  if (!hasServerAccounts()) return <main>{DATABASE_UNAVAILABLE_MESSAGE}</main>;
  return <ResetPasswordForm />;
}
