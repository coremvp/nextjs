"use client";

import type { AbstractIntlMessages } from "next-intl";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { DashboardLocale } from "@/i18n/config";
import { UiLocaleContext } from "@/components/ui/locale";

function DashboardUiLocale({
  children,
  locale,
}: {
  children: ReactNode;
  locale: DashboardLocale;
}) {
  const t = useTranslations("DashboardAccessibility");
  return (
    <UiLocaleContext.Provider
      value={{ locale, close: t("close"), notifications: t("notifications") }}
    >
      {children}
    </UiLocaleContext.Provider>
  );
}

export function DashboardI18nProvider({
  children,
  locale,
  messages,
}: {
  children: ReactNode;
  locale: DashboardLocale;
  messages: AbstractIntlMessages;
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <DashboardUiLocale locale={locale}>{children}</DashboardUiLocale>
    </NextIntlClientProvider>
  );
}
