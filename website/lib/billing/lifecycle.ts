import "server-only";

import { and, eq, inArray, isNotNull, lt } from "drizzle-orm";

import { db, schema } from "@/lib/db";
import { sendEmail } from "@/lib/email";

const { deployments, deploymentJobs, subscriptions, organizations } = schema;

type JobType = (typeof schema.jobType.enumValues)[number];

const opsInbox = () => process.env.OPS_EMAIL ?? process.env.CONTACT_TO_EMAIL ?? "contact@obsidura.com";

async function notifyOps(subject: string, lines: string[]) {
  await sendEmail({ to: opsInbox(), subject: `[Portal] ${subject}`, text: lines.join("\n") });
}

/**
 * Queues a job for a deployment unless the same kind is already waiting. Until a provisioner works this queue,
 * the email to ops is what gets it done.
 */
async function queueJob(deploymentId: string, type: JobType, reason: string): Promise<boolean> {
  const [pending] = await db()
    .select({ id: deploymentJobs.id })
    .from(deploymentJobs)
    .where(
      and(
        eq(deploymentJobs.deploymentId, deploymentId),
        eq(deploymentJobs.type, type),
        inArray(deploymentJobs.status, ["queued", "claimed"]),
      ),
    )
    .limit(1);
  if (pending) return false;
  await db().insert(deploymentJobs).values({ deploymentId, type, payload: { reason } });
  return true;
}

/** Withdraws waiting jobs of a kind (e.g. a suspend, once the customer has paid). */
async function withdrawJobs(deploymentIds: string[], type: JobType, why: string) {
  if (!deploymentIds.length) return;
  await db()
    .update(deploymentJobs)
    .set({ status: "failed", lastError: `withdrawn: ${why}` })
    .where(
      and(
        inArray(deploymentJobs.deploymentId, deploymentIds),
        eq(deploymentJobs.type, type),
        eq(deploymentJobs.status, "queued"),
      ),
    );
}

async function orgDeployments(organizationId: string) {
  return db()
    .select({ id: deployments.id, name: deployments.name, siteUrl: deployments.siteUrl, status: deployments.status })
    .from(deployments)
    .where(eq(deployments.organizationId, organizationId));
}

async function orgName(organizationId: string) {
  const [org] = await db()
    .select({ name: organizations.name })
    .from(organizations)
    .where(eq(organizations.id, organizationId));
  return org?.name ?? organizationId;
}

/** Paid (again): withdraw any pending suspension and bring back suspended deployments. */
export async function onPaymentRecovered(organizationId: string) {
  const deps = await orgDeployments(organizationId);
  await withdrawJobs(
    deps.map((d) => d.id),
    "suspend",
    "invoice paid",
  );
  const suspended = deps.filter((d) => d.status === "suspended");
  const queued = [];
  for (const d of suspended) if (await queueJob(d.id, "resume", "invoice paid")) queued.push(d);
  if (queued.length) {
    await notifyOps(`Resume: ${await orgName(organizationId)}`, [
      "Payment received. Bring these deployments back up:",
      ...queued.map((d) => `- ${d.name} (${d.siteUrl})`),
    ]);
  }
}

/** Subscription ended (canceled, or retries exhausted and Stripe ended it): suspend its deployments. */
export async function onSubscriptionEnded(organizationId: string) {
  const live = (await orgDeployments(organizationId)).filter((d) => d.status === "active");
  const queued = [];
  for (const d of live) if (await queueJob(d.id, "suspend", "subscription ended")) queued.push(d);
  if (queued.length) {
    await notifyOps(`Suspend: ${await orgName(organizationId)} (subscription ended)`, [
      "The subscription has ended. Suspend these deployments:",
      ...queued.map((d) => `- ${d.name} (${d.siteUrl})`),
    ]);
  }
}

/** A payment failed: tell ops the clock is running (Stripe emails the customer itself). */
export async function onPaymentFailed(organizationId: string, graceUntil: Date | null) {
  await notifyOps(`Payment failed: ${await orgName(organizationId)}`, [
    "A subscription payment failed. Stripe will retry and email the customer.",
    graceUntil ? `If it isn't paid by ${graceUntil.toUTCString()}, the deployment will be queued for suspension.` : "",
  ]);
}

/** Run on a schedule: subscriptions past their 3-day grace get their deployments queued for suspension. */
export async function enforceGracePeriods(): Promise<{ suspended: number }> {
  const lapsed = await db()
    .select({ organizationId: subscriptions.organizationId })
    .from(subscriptions)
    .where(
      and(
        inArray(subscriptions.status, ["past_due", "unpaid"]),
        isNotNull(subscriptions.graceUntil),
        lt(subscriptions.graceUntil, new Date()),
      ),
    );

  let suspended = 0;
  for (const { organizationId } of lapsed) {
    const live = (await orgDeployments(organizationId)).filter((d) => d.status === "active");
    const queued = [];
    for (const d of live) if (await queueJob(d.id, "suspend", "unpaid after 3-day grace")) queued.push(d);
    if (queued.length) {
      suspended += queued.length;
      await notifyOps(`Suspend: ${await orgName(organizationId)} (unpaid)`, [
        "Payment is still failing after the 3-day grace period. Suspend these deployments:",
        ...queued.map((d) => `- ${d.name} (${d.siteUrl})`),
      ]);
    }
  }
  return { suspended };
}
