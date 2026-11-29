import type { StripeCatalogMode } from '@/config/stripe-catalog';

export function resolveStripeSecretKey(
  mode: StripeCatalogMode,
  secretKey?: string,
  liveSecretKey?: string,
): string {
  const key = (mode === 'live' ? liveSecretKey || secretKey : secretKey)?.trim();
  const pattern = mode === 'test' ? /^(sk_test_|rk_test_|rkcs_test_).+/ : /^(sk|rk)_live_.+/;
  if (!key || !pattern.test(key)) {
    throw new Error(`Configure a ${mode} Stripe secret key for NEXT_PUBLIC_STRIPE_MODE=${mode}`);
  }
  return key;
}
