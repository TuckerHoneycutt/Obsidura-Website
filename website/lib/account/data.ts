import "server-only";

import { asc, eq, inArray } from "drizzle-orm";

import type { SessionUser } from "@/lib/auth/session";
import { getBillingDetails, type BillingDetails } from "@/lib/billing/details";
import { getCurrentSubscription, getOrganizationForUser } from "@/lib/billing/service";
import { db, schema } from "@/lib/db";

const { deployments, deploymentMembers } = schema;

export type { BillingDetails };

export type AccountOverview = {
  user: SessionUser;
  organization: { id: string; name: string; hasBillingAccount: boolean } | null;
  subscription: {
    status: (typeof schema.subscriptionStatus.enumValues)[number];
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    // Set while a failed payment is being retried; the deployment is suspended after this.
    graceUntil: Date | null;
  } | null;
  deployments: {
    id: string;
    name: string;
    siteUrl: string;
    // The deployment's control console (today `<site>/control/`; later a central console such as
    // control.pantheon.com). Where the customer manages their apps, people and data.
    consoleUrl: string;
    status: (typeof schema.deploymentStatus.enumValues)[number];
    hostName: string | null;
    provider: string;
    createdAt: Date;
    members: { email: string; role: string }[];
  }[];
  // Null when there's no Stripe customer yet, or Stripe couldn't be reached.
  billing: BillingDetails | null;
};

/** Where a deployment's console lives. One place to change when consoles move to a central host. */
export function consoleUrlFor(siteUrl: string): string {
  return new URL("/control/", siteUrl).toString();
}

/** Everything the account page shows, for a signed-in user. */
export async function getAccountOverview(user: SessionUser): Promise<AccountOverview> {
  const org = await getOrganizationForUser(user.id);
  if (!org) return { user, organization: null, subscription: null, deployments: [], billing: null };

  const [sub, deps] = await Promise.all([
    getCurrentSubscription(org.id),
    db()
      .select({
        id: deployments.id,
        name: deployments.name,
        siteUrl: deployments.siteUrl,
        status: deployments.status,
        hostName: deployments.hostName,
        provider: deployments.provider,
        createdAt: deployments.createdAt,
      })
      .from(deployments)
      .where(eq(deployments.organizationId, org.id))
      .orderBy(asc(deployments.createdAt)),
  ]);

  const [members, billing] = await Promise.all([
    deps.length
      ? db()
          .select({ deploymentId: deploymentMembers.deploymentId, email: deploymentMembers.email, role: deploymentMembers.role })
          .from(deploymentMembers)
          .where(inArray(deploymentMembers.deploymentId, deps.map((d) => d.id)))
          .orderBy(asc(deploymentMembers.createdAt))
      : Promise.resolve([]),
    org.stripeCustomerId
      ? getBillingDetails(org.stripeCustomerId, sub?.stripeSubscriptionId).catch((error) => {
          console.error("Account: could not load billing details", error);
          return null;
        })
      : Promise.resolve(null),
  ]);

  return {
    user,
    organization: { id: org.id, name: org.name, hasBillingAccount: !!org.stripeCustomerId },
    subscription: sub
      ? {
          status: sub.status,
          currentPeriodEnd: sub.currentPeriodEnd,
          cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
          graceUntil: sub.graceUntil,
        }
      : null,
    deployments: deps.map((d) => ({
      ...d,
      consoleUrl: consoleUrlFor(d.siteUrl),
      members: members.filter((m) => m.deploymentId === d.id).map(({ email, role }) => ({ email, role })),
    })),
    billing,
  };
}
