import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PricingBillingPeriodProvider } from "@/components/pricing/pricing-billing-period";
import { siteConfig } from "@/config/site.config";
import { createPublicMetadata } from "@/lib/seo";

const pricingMetadata = createPublicMetadata({
  title: "Lifetime pricing demo",
  description:
    "Explore lifetime checkout and durable access with Stripe or Polar in this template.",
  path: "/pricing",
});

export const metadata: Metadata = {
  ...pricingMetadata,
  title: {
    default: "Lifetime pricing demo",
    template: siteConfig.titleTemplate,
  },
};

export default function PricingLayout({ children }: { children: ReactNode }) {
  return (
    <PricingBillingPeriodProvider>{children}</PricingBillingPeriodProvider>
  );
}
