import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";
import type Stripe from "stripe";

import { db, schema } from "@/lib/db";
import { planPriceId, stripe, usagePriceId } from "@/lib/stripe";

const { organizations, subscriptions } = schema;

/** After a failed payment, how long the deployment keeps running before it's suspended. */
export const GRACE_MS = 3 * 24 * 60 * 60 * 1000;

// Any subscription that hasn't ended. With one of these, "Subscribe" goes to billing instead of a new Checkout,
// so a pending or failing subscription can't be doubled.
const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "unpaid", "incomplete", "paused"]);

export type Plan = { priceId: string; amount: number; currency: string; interval: string; productName: string };

/** The plan as Stripe has it, so a price change in Stripe shows on the site without a deploy. */
export async function getPlan(): Promise<Plan> {
  const price = await stripe().prices.retrieve(planPriceId(), { expand: ["product"] });
  const product = price.product as Stripe.Product;
  return {
    priceId: price.id,
    amount: price.unit_amount ?? 0,
    currency: price.currency,
    interval: price.recurring?.interval ?? "month",
    productName: product.name,
  };
}

export async function getOrganizationForUser(userId: string) {
  const [org] = await db().select().from(organizations).where(eq(organizations.ownerUserId, userId)).limit(1);
  return org ?? null;
}

export async function getCurrentSubscription(organizationId: string) {
  const [sub] = await db()
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .orderBy(desc(subscriptions.createdAt))
    .limit(1);
  return sub ?? null;
}

export function isLive(sub: { status: string } | null): boolean {
  return !!sub && LIVE_STATUSES.has(sub.status);
}

/** The organization's Stripe customer, created on first use. Safe against double clicks. */
export async function ensureStripeCustomer(
  org: { id: string; name: string; stripeCustomerId: string | null },
  email: string,
): Promise<string> {
  if (org.stripeCustomerId) return org.stripeCustomerId;

  const customer = await stripe().customers.create(
    { email, name: org.name, metadata: { organization_id: org.id } },
    { idempotencyKey: `customer-${org.id}` },
  );
  const [updated] = await db()
    .update(organizations)
    .set({ stripeCustomerId: customer.id })
    .where(and(eq(organizations.id, org.id), isNull(organizations.stripeCustomerId)))
    .returning({ id: organizations.stripeCustomerId });
  if (updated?.id) return updated.id;

  // Someone else won the race: use theirs.
  const [row] = await db()
    .select({ id: organizations.stripeCustomerId })
    .from(organizations)
    .where(eq(organizations.id, org.id));
  return row?.id ?? customer.id;
}

/** The flat access fee, plus the metered usage price once one is configured (metered prices take no quantity). */
function checkoutLineItems(): Stripe.Checkout.SessionCreateParams.LineItem[] {
  const usage = usagePriceId();
  return [{ price: planPriceId(), quantity: 1 }, ...(usage ? [{ price: usage }] : [])];
}

export async function createCheckoutSession(input: {
  organizationId: string;
  customerId: string;
  origin: string;
}): Promise<string> {
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: input.customerId,
    client_reference_id: input.organizationId,
    line_items: checkoutLineItems(),
    subscription_data: {
      billing_mode: { type: "flexible" },
      metadata: { organization_id: input.organizationId },
    },
    billing_address_collection: "auto",
    tax_id_collection: { enabled: true },
    customer_update: { name: "auto", address: "auto" },
    success_url: `${input.origin}/account?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.origin}/pricing?checkout=canceled`,
  });
  if (!session.url) throw new Error("Checkout session has no URL");
  return session.url;
}

export async function createPortalSession(customerId: string, origin: string): Promise<string> {
  const session = await stripe().billingPortal.sessions.create({
    customer: customerId,
    return_url: `${origin}/account`,
  });
  return session.url;
}

/**
 * Writes a Stripe subscription into our table. Called by the webhook (the source of truth) and, as a shortcut,
 * when the customer returns from Checkout, so the account page is right even if the webhook is a moment behind.
 */
export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let organizationId = sub.metadata?.organization_id;
  if (!organizationId) {
    const [org] = await db()
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.stripeCustomerId, customerId))
      .limit(1);
    organizationId = org?.id;
  }
  if (!organizationId) {
    console.warn("Stripe subscription with no matching organization:", sub.id);
    return;
  }

  // The access fee's item, not the usage item: its price and period are what the account page shows.
  const items = sub.items.data;
  const item =
    items.find((i) => i.price.id === planPriceId()) ??
    items.find((i) => i.price.recurring?.usage_type !== "metered") ??
    items[0];
  const periodEnd = item?.current_period_end ? new Date(item.current_period_end * 1000) : null;
  const status = sub.status as (typeof schema.subscriptionStatus.enumValues)[number];

  const [existing] = await db()
    .select({ graceUntil: subscriptions.graceUntil })
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, sub.id))
    .limit(1);

  // Grace starts at the first failed payment and isn't extended by later retries; paying clears it.
  const failing = status === "past_due" || status === "unpaid";
  const graceUntil = failing ? (existing?.graceUntil ?? new Date(Date.now() + GRACE_MS)) : null;

  const values = {
    organizationId,
    stripePriceId: item?.price.id ?? planPriceId(),
    status,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    graceUntil,
  };
  await db()
    .insert(subscriptions)
    .values({ stripeSubscriptionId: sub.id, ...values })
    .onConflictDoUpdate({ target: subscriptions.stripeSubscriptionId, set: values });
}

/** On return from Checkout: sync the subscription now, if the session really belongs to this organization. */
export async function syncFromCheckoutSession(sessionId: string, organizationId: string): Promise<void> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return;
  const session = await stripe().checkout.sessions.retrieve(sessionId, { expand: ["subscription"] });
  if (session.client_reference_id !== organizationId) return;
  if (session.subscription && typeof session.subscription !== "string") {
    await syncSubscription(session.subscription);
  }
}
