import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { dashboardLocaleCookie, resolveDashboardLocale } from "./config";

export default getRequestConfig(async () => {
  const locale = resolveDashboardLocale(
    (await cookies()).get(dashboardLocaleCookie)?.value,
  );
  return {
    locale,
    timeZone: "UTC",
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});
