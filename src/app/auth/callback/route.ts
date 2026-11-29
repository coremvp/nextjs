import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getURL } from "@/utils/helpers";

const callbackFailureUrl = () => getURL("/signin?auth_error=callback");

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;

  if (searchParams.has("error")) {
    return NextResponse.redirect(callbackFailureUrl());
  }

  const code = searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(getURL("/auth/reset-password"));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(callbackFailureUrl());
    }

    return NextResponse.redirect(getURL("/dashboard"));
  } catch {
    return NextResponse.redirect(callbackFailureUrl());
  }
}
