import { eq } from "drizzle-orm";
import type Stripe from "stripe";

import { onPaymentFailed, onPaymentRecovered, onSubscriptionEnded } from "@/lib/billing/lifecycle";
import { syncSubscription } from "@/lib/billing/service";
import { db, schema } from "@/lib/db";
import { stripe } from "@/lib/stripe";

const { stripeEvents, subscriptions } = schema;

// Stripe's events are the only thing that changes billing state. Each is handled once (stripe_events), and
// every handler is safe to repeat, so a retry after a partial failure does no harm.

async function subscriptionFor(id: string | null | undefined): Promise<Stripe.Subscription | null> {
  return id ? stripe().subscriptions.retrieve(id) : null;
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const ref = invoice.parent?.subscription_details?.subscription;
  return typeof ref === "string" ? ref : (ref?.id ?? null);
}

async function organizationOf(subscriptionId: string): Promise<{ organizationId: string; graceUntil: Date | null } | null> {
  const [row] = await db()
    .select({ organizationId: subscriptions.organizationId, graceUntil: subscriptions.graceUntil })
    .from(subscriptions)
    .where(eq(subscriptions.stripeSubscriptionId, subscriptionId))
    .limit(1);
  return row ?? null;
}

async function handle(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode !== "subscription") return;
      const id = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      const sub = await subscriptionFor(id);
      if (sub) await syncSubscription(sub);
      return;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated": {
      // Re-read rather than trust the payload's snapshot: events can arrive out of order.
      const sub = await subscriptionFor(event.data.object.id);
      if (sub) await syncSubscription(sub);
      return;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object;
      await syncSubscription(sub);
      const org = await organizationOf(sub.id);
      if (org) await onSubscriptionEnded(org.organizationId);
      return;
    }

    case "invoice.payment_failed": {
      const id = invoiceSubscriptionId(event.data.object);
      const sub = await subscriptionFor(id);
      if (!sub) return;
      await syncSubscription(sub);
      const org = await organizationOf(sub.id);
      if (org) await onPaymentFailed(org.organizationId, org.graceUntil);
      return;
    }

    case "invoice.paid": {
      const id = invoiceSubscriptionId(event.data.object);
      const sub = await subscriptionFor(id);
      if (!sub) return;
      await syncSubscription(sub);
      const org = await organizationOf(sub.id);
      if (org) await onPaymentRecovered(org.organizationId);
      return;
    }
  }
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return new Response("Not configured", { status: 500 });
  }
  if (!signature) return new Response("Missing signature", { status: 400 });

  // The signature covers the exact bytes Stripe sent, so read the raw body.
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(body, signature, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const [seen] = await db().select({ id: stripeEvents.id }).from(stripeEvents).where(eq(stripeEvents.id, event.id));
  if (seen) return Response.json({ received: true, duplicate: true });

  try {
    await handle(event);
  } catch (err) {
    console.error("Stripe webhook handler failed:", event.type, event.id, err);
    // 500 makes Stripe retry later.
    return new Response("Handler failed", { status: 500 });
  }

  await db().insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing();
  return Response.json({ received: true });
}
