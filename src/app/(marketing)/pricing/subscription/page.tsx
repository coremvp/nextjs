import { SubscriptionPricing } from "@/components/pricing";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { pricingProviderCookie } from "@/types/payments";
import { getPricingCheckoutOptions } from "@/services/billing/checkout";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Subscription pricing demo",
  description:
    "Test monthly and yearly subscription checkout included in this template.",
};

export default async function SubscriptionPricingPage({
  searchParams,
}: {
  searchParams: Promise<{ provider?: string | string[] }>;
}) {
  const query = await searchParams;
  const savedProvider = (await cookies()).get(pricingProviderCookie)?.value;
  const checkout = getPricingCheckoutOptions(
    "subscription",
    query.provider ?? savedProvider,
  );
  return <SubscriptionPricing checkout={checkout} />;
}
