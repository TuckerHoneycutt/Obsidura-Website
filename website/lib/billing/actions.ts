"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
import { portalReturn } from "@/lib/account/return-to";
import { isTestUser } from "@/lib/auth/test-account";

import {
  createCheckoutSession,
  createPortalSession,
  ensureStripeCustomer,
  getCurrentSubscription,
  getOrganizationForUser,
  isLive,
} from "./service";

/** This site's origin, for Stripe's return URLs. */
async function origin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return configured ?? "https://obsidura.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Subscribe: sends a signed-in customer to Stripe Checkout, or to billing if they already subscribe. */
export async function startCheckoutAction(): Promise<void> {
  const user = await requireUser("/pricing");
  if (isTestUser(user)) redirect(await portalReturn("test-billing", { path: "/account" }));
  const org = await getOrganizationForUser(user.id);
  if (!org) redirect("/account");

  const base = await origin();
  const customerId = await ensureStripeCustomer(org, user.email);
  const current = await getCurrentSubscription(org.id);
  const url = isLive(current)
    ? await createPortalSession(customerId, base)
    : await createCheckoutSession({ organizationId: org.id, customerId, origin: base });
  redirect(url);
}

/** Manage billing: Stripe's customer portal (card, invoices, cancel). */
export async function openBillingPortalAction(): Promise<void> {
  const user = await requireUser("/account");
  if (isTestUser(user)) redirect(await portalReturn("test-billing", { path: "/account" }));
  const org = await getOrganizationForUser(user.id);
  if (!org) redirect("/account");
  const customerId = await ensureStripeCustomer(org, user.email);
  redirect(await createPortalSession(customerId, await origin()));
}
