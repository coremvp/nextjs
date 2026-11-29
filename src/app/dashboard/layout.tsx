import { connection } from "next/server";
import { DATABASE_UNAVAILABLE_MESSAGE } from "@/lib/supabase/config";
import { hasServerAccounts } from "@/lib/supabase/available.server";
import type { Metadata } from "next";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { DashboardI18nProvider } from "@/components/dashboard/dashboard-i18n-provider";
import { resolveDashboardLocale } from "@/i18n/config";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import {
  getOrganizationsSchemaStatus,
  OrganizationsSchemaMisconfiguredError,
} from "@/lib/db/repositories/organization.repository";
import { createNoIndexMetadata } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("DashboardServer");
  return createNoIndexMetadata(t("title"), t("description"));
}

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await connection();
  if (!hasServerAccounts()) return <main>{DATABASE_UNAVAILABLE_MESSAGE}</main>;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/signin");
  }

  let organizationsState: "missing" | "ready" | "misconfigured";

  try {
    organizationsState = (await getOrganizationsSchemaStatus()).state;
  } catch (schemaError) {
    if (schemaError instanceof OrganizationsSchemaMisconfiguredError) {
      organizationsState = "misconfigured";
    } else {
      throw schemaError;
    }
  }

  const t = await getTranslations("DashboardServer");
  const fullName =
    typeof user.user_metadata.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : "";

  return (
    <DashboardI18nProvider
      locale={resolveDashboardLocale(await getLocale())}
      messages={await getMessages()}
    >
      <DashboardShell
        organizationsState={organizationsState}
        user={{
          email: user.email ?? t("signedInUser"),
          name: fullName || user.email?.split("@", 1)[0] || t("account"),
        }}
      >
        {children}
      </DashboardShell>
    </DashboardI18nProvider>
  );
}
