import type { Metadata } from "next";

import { siteConfig } from "@/config/site.config";
import { createPublicMetadata } from "@/lib/seo";

const subscriptionPricingMetadata = createPublicMetadata({
  title: "Subscription pricing demo",
  description:
    "Explore monthly and yearly subscription checkout with Stripe or Polar in this template.",
  path: "/pricing/subscription",
});

export const metadata: Metadata = {
  ...subscriptionPricingMetadata,
  title: {
    default: "Subscription pricing demo",
    template: siteConfig.titleTemplate,
  },
};

export default function SubscriptionPricingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
