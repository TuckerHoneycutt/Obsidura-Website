import "server-only";

import type Stripe from "stripe";

import { stripe } from "@/lib/stripe";

/** What the Billing tab shows beyond our own subscription row, read live from Stripe. */
export type BillingDetails = {
  price: { amount: number; currency: string; interval: string } | null;
  paymentMethod: { brand: string; last4: string; expMonth: number; expYear: number } | null;
  upcoming: { amount: number; currency: string; date: Date } | null;
  billingEmail: string | null;
  invoices: {
    id: string;
    number: string | null;
    date: Date;
    amount: number;
    currency: string;
    status: "paid" | "open" | "void" | "uncollectible" | "draft";
    url: string | null;
    pdf: string | null;
  }[];
};

function card(pm: string | Stripe.PaymentMethod | null | undefined): BillingDetails["paymentMethod"] {
  if (!pm || typeof pm === "string" || !pm.card) return null;
  return { brand: pm.card.brand, last4: pm.card.last4, expMonth: pm.card.exp_month, expYear: pm.card.exp_year };
}

/**
 * The customer's card, next charge and recent invoices. Each part is fetched on its own and may be null:
 * a Stripe hiccup leaves a gap on the page rather than breaking it.
 */
export async function getBillingDetails(customerId: string, subscriptionId?: string | null): Promise<BillingDetails> {
  const s = stripe();
  const [customer, sub, invoices, upcoming] = await Promise.allSettled([
    s.customers.retrieve(customerId, { expand: ["invoice_settings.default_payment_method"] }),
    subscriptionId
      ? s.subscriptions.retrieve(subscriptionId, { expand: ["default_payment_method", "items.data.price"] })
      : Promise.resolve(null),
    s.invoices.list({ customer: customerId, limit: 12 }),
    subscriptionId ? s.invoices.createPreview({ customer: customerId, subscription: subscriptionId }) : Promise.resolve(null),
  ]);

  const cust = customer.status === "fulfilled" && !customer.value.deleted ? customer.value : null;
  const subscription = sub.status === "fulfilled" ? sub.value : null;
  const item = subscription?.items.data.find((i) => i.price.recurring?.usage_type !== "metered");
  const next = upcoming.status === "fulfilled" ? upcoming.value : null;

  return {
    price: item?.price.unit_amount != null
      ? { amount: item.price.unit_amount, currency: item.price.currency, interval: item.price.recurring?.interval ?? "month" }
      : null,
    paymentMethod: card(subscription?.default_payment_method) ?? card(cust?.invoice_settings?.default_payment_method),
    upcoming: next
      ? { amount: next.amount_due, currency: next.currency, date: new Date((next.next_payment_attempt ?? next.period_end) * 1000) }
      : null,
    billingEmail: cust?.email ?? null,
    invoices:
      invoices.status === "fulfilled"
        ? invoices.value.data
            .filter((inv) => inv.status !== "draft")
            .map((inv) => ({
              id: inv.id ?? inv.number ?? String(inv.created),
              number: inv.number,
              date: new Date(inv.created * 1000),
              amount: inv.status === "paid" ? inv.amount_paid : inv.amount_due,
              currency: inv.currency,
              status: (inv.status ?? "open") as BillingDetails["invoices"][number]["status"],
              url: inv.hosted_invoice_url ?? null,
              pdf: inv.invoice_pdf ?? null,
            }))
        : [],
  };
}
