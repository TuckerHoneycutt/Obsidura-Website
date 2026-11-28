import "server-only";

import { getPlan } from "./service";

export type DisplayPrice = { price: string; interval: string };

// Pages showing the price must render even if Stripe is unreachable or misconfigured, so any failure falls back
// to the list price.
const FALLBACK_PRICE: DisplayPrice = { price: "$50", interval: "month" };

/** The plan's price as Stripe has it, formatted for display ("$50", "month"). */
export async function loadDisplayPrice(): Promise<DisplayPrice> {
  try {
    const plan = await getPlan();
    const amount = plan.amount / 100;
    const price = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: plan.currency.toUpperCase(),
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
    return { price, interval: plan.interval };
  } catch (error) {
    console.error("Could not load the plan price from Stripe", error);
    return FALLBACK_PRICE;
  }
}
