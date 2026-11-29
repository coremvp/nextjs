import { connection } from "next/server";
import { DATABASE_UNAVAILABLE_MESSAGE } from "@/lib/supabase/config";
import { hasServerAccounts } from "@/lib/supabase/available.server";
import { AuthCover } from "@/components/auth-cover";
import { SignupForm } from "@/components/signup-form";

export default async function SignupPage() {
  await connection();
  if (!hasServerAccounts()) return <main>{DATABASE_UNAVAILABLE_MESSAGE}</main>;
  return (
    <main className="grid min-h-svh bg-background md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <SignupForm />
      <AuthCover />
    </main>
  );
}
