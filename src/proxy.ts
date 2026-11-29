import { isMarkdownPreferred } from "fumadocs-core/negotiation";
import { type NextRequest, NextResponse } from "next/server";

import { getMarkdownRewritePath } from "@/lib/markdown-routes";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  const sessionResponse = await updateSession(request);
  const rewritePath = getMarkdownRewritePath(
    request.nextUrl.pathname,
    isMarkdownPreferred(request),
    request.method,
  );

  if (!rewritePath) return sessionResponse;

  const response = NextResponse.rewrite(new URL(rewritePath, request.nextUrl), {
    request: { headers: request.headers },
  });

  for (const cookie of sessionResponse.cookies.getAll()) {
    response.cookies.set(cookie);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|llms.txt|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
