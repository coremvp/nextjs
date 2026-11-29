import { connection } from "next/server";
import { DATABASE_UNAVAILABLE_MESSAGE } from "@/lib/supabase/config";
import { hasServerAccounts } from "@/lib/supabase/available.server";
import { AuthCover } from "@/components/auth-cover";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string | string[] }>;
}) {
  await connection();
  if (!hasServerAccounts()) return <main>{DATABASE_UNAVAILABLE_MESSAGE}</main>;
  const authError = (await searchParams).auth_error;

  return (
    <main className="grid min-h-svh bg-background md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <LoginForm authCallbackFailed={authError === "callback"} />
      <AuthCover />
    </main>
  );
}
