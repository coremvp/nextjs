import type { Metadata } from "next";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { DashboardI18nProvider } from "@/components/dashboard/dashboard-i18n-provider";
import { resolveDashboardLocale } from "@/i18n/config";

import { DemoDashboard } from "@/components/dashboard/demo-dashboard";
import { createNoIndexMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("DashboardServer");
  return createNoIndexMetadata(t("demoTitle"), t("demoDescription"));
}

export default async function DashboardDemoLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <DashboardI18nProvider
      locale={resolveDashboardLocale(await getLocale())}
      messages={await getMessages()}
    >
      <DemoDashboard>{children}</DemoDashboard>
    </DashboardI18nProvider>
  );
}
