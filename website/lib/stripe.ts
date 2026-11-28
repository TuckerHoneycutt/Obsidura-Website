import "server-only";

import Stripe from "stripe";

let client: Stripe | undefined;

/** The Stripe client. Server only; uses the SDK's pinned API version. */
export function stripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client = new Stripe(key, { appInfo: { name: "obsidura-website" }, maxNetworkRetries: 2 });
  return client;
}

/** The one plan: $50/month (lookup key obsidura_standard_monthly). */
export function planPriceId(): string {
  const id = process.env.STRIPE_PRICE_ID;
  if (!id) throw new Error("STRIPE_PRICE_ID is not set");
  return id;
}

/**
 * The optional metered price for usage (API tokens), billed on top of the flat access fee. Unset until usage
 * billing is configured in Stripe; while unset, checkout and the pricing page show the flat fee only.
 */
export function usagePriceId(): string | null {
  return process.env.STRIPE_USAGE_PRICE_ID || null;
}
