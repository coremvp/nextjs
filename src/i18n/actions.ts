"use server";

import { cookies } from "next/headers";
import { dashboardLocaleCookie, isDashboardLocale } from "./config";

export async function setDashboardLocale(locale: unknown) {
  if (!isDashboardLocale(locale)) return { ok: false } as const;

  (await cookies()).set(dashboardLocaleCookie, locale, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return { ok: true } as const;
}
