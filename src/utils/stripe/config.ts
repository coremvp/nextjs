import Stripe from "stripe";
import { getStripeCatalogMode } from "@/config/stripe-catalog";
import { resolveStripeSecretKey } from "./credentials";

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeInstance) {
    const apiKey = resolveStripeSecretKey(
      getStripeCatalogMode(),
      process.env.STRIPE_SECRET_KEY,
      process.env.STRIPE_SECRET_KEY_LIVE,
    );

    stripeInstance = new Stripe(apiKey, {
      apiVersion: "2025-09-30.clover",
      // Use request-scoped fetch in Workers instead of Node's shared socket agent.
      httpClient:
        typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers"
          ? Stripe.createFetchHttpClient()
          : undefined,
      appInfo: {
        name: "CoreMVP",
        version: "0.1.0",
      },
    });
  }

  return stripeInstance;
}

export const stripe = new Proxy({} as Stripe, {
  get(_, prop) {
    return (getStripe() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
