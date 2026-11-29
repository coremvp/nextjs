export const DATABASE_UNAVAILABLE_MESSAGE = "Connect your database to enable accounts.";

export const hasSupabaseConfig = () => Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
