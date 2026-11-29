"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAccountsAvailable } from "@/lib/supabase/accounts-action";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { useEffect } from "react";

export const AUTH_QUERY_KEY = ["auth", "session"] as const;
const ACCOUNTS_QUERY_KEY = ["auth", "available"] as const;

export function useGetUserSession() {
  const queryClient = useQueryClient();
  // A kept Supabase session never shows as signed in while accounts are off.
  const accountsQuery = {
    queryKey: ACCOUNTS_QUERY_KEY,
    queryFn: () => getAccountsAvailable(),
    staleTime: Infinity,
  };
  const { data: accountsAvailable } = useQuery({ ...accountsQuery, enabled: hasSupabaseConfig() });
  const supabase = accountsAvailable === true ? createClient() : null;

  const query = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      if (!hasSupabaseConfig()) return null;
      if (!(await queryClient.fetchQuery(accountsQuery))) return null;
      const { data, error } = await createClient().auth.getSession();
      if (error) throw error;
      return data.session;
    },
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const previous = queryClient.getQueryData<{ user?: { id: string } }>(
        AUTH_QUERY_KEY,
      );
      if (previous?.user?.id && previous.user.id !== session?.user.id) {
        void queryClient.cancelQueries({ queryKey: ["projects"] });
        queryClient.removeQueries({ queryKey: ["projects"] });
      }
      queryClient.setQueryData(AUTH_QUERY_KEY, session);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase, queryClient]);

  return query;
}

export function useUser() {
  const { data: session } = useGetUserSession();
  return session?.user ?? null;
}

export function useSession() {
  const { data: session } = useGetUserSession();
  return session;
}
