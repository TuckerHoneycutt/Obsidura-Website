import type { AccountOverview } from "@/lib/account/data";
import { displayUrl, formatMoney, hasEnded, PLAN_NAME } from "../account/ui";

/**
 * The account as a dated record: every entry here comes straight from the overview (invoices, deployments,
 * the subscription's dates, the email check). Nothing is inferred beyond what those fields say.
 */
export type Tone = "ok" | "attention" | "neutral";

export type HistoryEvent = {
  id: string;
  date: Date;
  title: string;
  detail?: string;
  tone: Tone;
  upcoming: boolean;
  link?: { href: string; label: string };
  // Upcoming entries that need the customer get the card button beside them.
  needsCard?: boolean;
};

const INVOICE_WORD: Record<string, string> = {
  paid: "Paid",
  open: "Due",
  void: "Voided",
  uncollectible: "Not collected",
  draft: "Draft",
};

const DEPLOYMENT_NOW: Record<AccountOverview["deployments"][number]["status"], string> = {
  active: "Live now",
  provisioning: "Still being set up",
  planned: "Scheduled",
  suspended: "Suspended now",
  failed: "Setup needs attention",
  deprovisioned: "Removed since",
};

export function failingPayment(o: AccountOverview): boolean {
  return o.subscription?.status === "past_due" || o.subscription?.status === "unpaid";
}

export function buildHistory(o: AccountOverview, now = new Date()): HistoryEvent[] {
  const events: HistoryEvent[] = [];
  const sub = o.subscription;
  const failing = failingPayment(o);
  const isFuture = (d: Date) => d.getTime() > now.getTime();

  // Upcoming: the next charge (or retry), the grace deadline, the renewal or end of the plan.
  if (o.billing?.upcoming && sub && !hasEnded(sub)) {
    const u = o.billing.upcoming;
    events.push({
      id: "upcoming-charge",
      date: u.date,
      title: failing ? "Payment will be retried" : "Next charge",
      detail: `${formatMoney(u.amount, u.currency)}${o.billing.paymentMethod ? ` to the card ending ${o.billing.paymentMethod.last4}` : ""}`,
      tone: failing ? "attention" : "neutral",
      upcoming: isFuture(u.date),
    });
  }
  if (failing && sub?.graceUntil) {
    events.push({
      id: "grace",
      date: sub.graceUntil,
      title: "Last day to update your card",
      detail: "Your deployment is suspended after this date if the payment hasn't gone through.",
      tone: "attention",
      upcoming: isFuture(sub.graceUntil),
      needsCard: true,
    });
  }
  if (sub?.currentPeriodEnd) {
    const end = sub.currentPeriodEnd;
    if (sub.cancelAtPeriodEnd && !hasEnded(sub)) {
      events.push({
        id: "plan-ends",
        date: end,
        title: `${PLAN_NAME} ends`,
        detail: "Canceled. The plan runs until this date and won't renew.",
        tone: "neutral",
        upcoming: isFuture(end),
      });
    } else if (hasEnded(sub)) {
      events.push({ id: "plan-ended", date: end, title: `${PLAN_NAME} ended`, tone: "neutral", upcoming: isFuture(end) });
    } else if (!o.billing?.upcoming && isFuture(end)) {
      events.push({ id: "renews", date: end, title: `${PLAN_NAME} renews`, tone: "neutral", upcoming: true });
    }
  }

  // Recorded: invoices.
  const latestOpen = o.billing?.invoices.find((i) => i.status === "open")?.id;
  for (const inv of o.billing?.invoices ?? []) {
    const amount = formatMoney(inv.amount, inv.currency);
    const failed = failing && inv.id === latestOpen;
    events.push({
      id: `invoice-${inv.id}`,
      date: inv.date,
      title: failed ? "Payment failed" : `${INVOICE_WORD[inv.status] ?? inv.status} ${amount}`,
      detail: `${failed ? `${amount} · ` : ""}Invoice${inv.number ? ` ${inv.number}` : ""}`,
      tone: failed ? "attention" : inv.status === "paid" ? "ok" : "neutral",
      upcoming: false,
      link: inv.pdf
        ? { href: inv.pdf, label: "PDF" }
        : inv.url
          ? { href: inv.url, label: "View invoice" }
          : undefined,
    });
  }

  // Recorded: deployments.
  for (const d of o.deployments) {
    events.push({
      id: `deployment-${d.id}`,
      date: d.createdAt,
      title: `${d.name} set up`,
      detail: `${DEPLOYMENT_NOW[d.status]} · ${displayUrl(d.siteUrl)}`,
      tone: d.status === "active" ? "ok" : d.status === "suspended" || d.status === "failed" ? "attention" : "neutral",
      upcoming: false,
    });
  }

  if (o.user.emailVerifiedAt) {
    events.push({
      id: "verified",
      date: o.user.emailVerifiedAt,
      title: "Email verified",
      detail: o.user.email,
      tone: "neutral",
      upcoming: false,
    });
  }

  return events.sort((a, b) => b.date.getTime() - a.date.getTime());
}

const monthFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
export const monthLabel = (d: Date) => monthFormat.format(d);
export const monthKey = (d: Date) => `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
const weekdayFormat = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
export const weekday = (d: Date) => weekdayFormat.format(d);
