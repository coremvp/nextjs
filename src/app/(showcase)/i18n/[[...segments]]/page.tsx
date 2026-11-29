import "server-only";

import { notFound } from "next/navigation";

import {
  getValidatedI18nShowcaseConfig,
  I18nShowcase,
  resolveShowcaseRoute,
} from "../../../../../examples/i18n/showcase-router";
import { createNoIndexMetadata } from "@/lib/seo";

export const metadata = createNoIndexMetadata(
  "Internationalization example",
  "An isolated English and French internationalization example.",
);

type I18nShowcasePageProps = {
  params: Promise<{ segments?: string[] }>;
};

export default async function I18nShowcasePage({
  params,
}: I18nShowcasePageProps) {
  const config = getValidatedI18nShowcaseConfig();
  const enabledByDeployment = process.env.COREMVP_I18N_SHOWCASE === "true";

  if (!config || (!config.enabled && !enabledByDeployment)) {
    notFound();
  }

  const location = resolveShowcaseRoute((await params).segments);
  if (!location || !config.locales.includes(location.locale)) {
    notFound();
  }

  return <I18nShowcase {...location} />;
}
