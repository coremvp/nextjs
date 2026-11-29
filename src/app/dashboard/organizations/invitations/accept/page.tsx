import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AcceptInvitation } from "@/components/organizations/accept-invitation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("DashboardServer");
  return {
    referrer: "no-referrer",
    robots: { follow: false, index: false },
    title: t("acceptInvitation"),
  };
}

export default function AcceptOrganizationInvitationPage() {
  return <AcceptInvitation />;
}
