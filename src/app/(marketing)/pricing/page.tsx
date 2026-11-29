import { LifetimePricing } from "@/components/pricing";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { pricingProviderCookie } from "@/types/payments";
import { getPricingCheckoutOptions } from "@/services/billing/checkout";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lifetime pricing demo",
  description:
    "Test the one-time checkout and durable access flow included in this template.",
};

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ provider?: string | string[] }>;
}) {
  const query = await searchParams;
  const savedProvider = (await cookies()).get(pricingProviderCookie)?.value;
  const checkout = getPricingCheckoutOptions(
    "lifetime",
    query.provider ?? savedProvider,
  );
  return <LifetimePricing checkout={checkout} />;
}
