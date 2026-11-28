import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { FormButton } from "@/components/account/form-button";
import { signOutEverywhereAction } from "@/lib/account/actions";
import { logOutAction } from "@/lib/auth/actions";
import { openBillingPortalAction, startCheckoutAction } from "@/lib/billing/actions";
import { BOOKING_URL } from "@/lib/booking";
import { cn } from "@/lib/utils";
import { loadPortal } from "../account/load";
import {
  brandLabel,
  DEPLOYMENT_STATUS,
  displayUrl,
  formatDate,
  formatMoney,
  formatShortDate,
  hasEnded,
  PLAN_NAME,
  roleLabel,
  subscriptionStatus,
  type Billing,
  type Deployment,
  type Overview,
  type Subscription,
  type Tone,
} from "../account/ui";

// "Compact grid": the whole account on one screen, like an instrument panel. Panels share one hairline frame
// on a 12-column grid; they differ by size and position, not color. Every panel uses the same three rows:
// a caps label on top, a serif reading in the middle, a sans detail line under it, actions on a shared bottom.

export const metadata: Metadata = {
  title: "Your account - Obsidura",
  robots: { index: false, follow: false },
};

const inter = Inter({ subsets: ["latin"], display: "swap" });

const nums = "[font-variant-numeric:lining-nums_tabular-nums]";
const label = "text-[11px] leading-5 font-medium tracking-[0.14em] uppercase text-ink-mute";
const reading = cn("font-display text-[2rem] leading-10 font-normal text-ink", nums);
const detail = "text-[13px] leading-5 text-ink-mute";
const focus =
  "outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper";
const btn = cn(
  "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[3px] px-3 text-[13px] font-medium whitespace-nowrap transition-colors disabled:cursor-wait disabled:opacity-50",
  focus
);
const btnInk = cn(btn, "bg-ink text-paper hover:bg-ink-soft");
const btnLine = cn(btn, "text-ink shadow-[inset_0_0_0_1px_var(--rule)] hover:shadow-[inset_0_0_0_1px_var(--ink-mute)]");
const textLink = cn(
  "rounded-[2px] text-[13px] leading-5 text-ink underline decoration-rule underline-offset-4 hover:decoration-ink",
  focus
);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { overview, checkout, notice } = await loadPortal(await searchParams, "/account_4");
  const { user, organization, subscription: sub, deployments } = overview;

  const failing = sub?.status === "past_due" || sub?.status === "unpaid";
  const live = !!sub && (sub.status === "active" || sub.status === "trialing");
  const running = deployments.filter((d) => d.status === "active").length;

  return (
    <main
      id="content"
      tabIndex={-1}
      className={cn(inter.className, "flex flex-1 justify-center px-5 pt-8 pb-16 outline-none sm:px-8 lg:pt-10")}
    >
      <div className="w-full max-w-[1200px]">
        {/* Head: one line. Who and which organization on the left, Log out on the right. */}
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-5">
          <div className="min-w-0">
            <p className={label}>Account</p>
            <h1 className="font-display text-[2.25rem] leading-[2.75rem] font-normal tracking-tight break-words text-ink">
              {organization?.name ?? "Your account"}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <p className={cn(detail, "hidden lg:block")}>
              Signed in as <span className="text-ink-soft">{user.email}</span>
            </p>
            {/* On desktop Log out sits in the login panel on the same screen; on phones it's also up here. */}
            <form action={logOutAction} className="lg:hidden">
              <button type="submit" className={btnLine}>
                Log out
              </button>
            </form>
          </div>
        </header>

        {notice === "test-billing" || checkout === "success" ? (
          <p role="status" className="mb-3 border border-rule px-4 py-2.5 text-[13px] leading-5 text-ink-soft">
            {notice === "test-billing"
              ? "This is the test account, so billing isn’t connected to Stripe."
              : live
                ? "Checkout complete. Your plan is active."
                : "Checkout complete. Your plan will show here in a moment; refresh the page if it doesn’t."}
          </p>
        ) : null}

        {/* The panel: hairlines come from the 1px gaps showing the rule color behind the panels. */}
        <div className="grid grid-cols-1 gap-px border border-rule bg-rule lg:grid-cols-12 lg:grid-rows-[auto_auto_auto_auto]">
          <DeploymentsPanel deployments={deployments} running={running} hasPlan={live || failing} />
          {failing ? (
            <FailedPanel sub={sub} billing={overview.billing} />
          ) : (
            <>
              <PlanPanel overview={overview} />
              <NextChargePanel sub={sub} billing={overview.billing} />
            </>
          )}
          <CardPanel overview={overview} failing={failing} />
          <InvoicesPanel overview={overview} />
          <TeamPanel deployments={deployments} />
          <AccountPanel user={user} />
        </div>

      </div>
    </main>
  );
}

/* ---------- Frame ---------- */

function Panel({
  id,
  title,
  aside,
  className,
  tone,
  children,
  foot,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  className?: string;
  tone?: "warn";
  children: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-h`}
      className={cn(
        "flex min-w-0 flex-col bg-paper p-5 light:bg-white",
        tone === "warn" && "bg-gilt-glow light:bg-gilt-glow shadow-[inset_0_0_0_1px_var(--gilt)]",
        className
      )}
    >
      <div className="flex h-5 items-center justify-between gap-3">
        <h2 id={`${id}-h`} className={cn(label, tone === "warn" && "text-gilt")}>
          {title}
        </h2>
        {aside ? <div className={cn(label, "tracking-normal normal-case", nums)}>{aside}</div> : null}
      </div>
      <div className="mt-3 flex-1">{children}</div>
      {foot ? <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">{foot}</div> : null}
    </section>
  );
}

function Lamp({ tone }: { tone: Tone }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        tone === "ok" && "bg-ok shadow-[0_0_0_3px_var(--ok-wash)]",
        tone === "attention" && "bg-gilt shadow-[0_0_0_3px_var(--gilt-glow)]",
        tone === "neutral" && "bg-ink-faint"
      )}
    />
  );
}

function BillingButton({ label: text = "Manage billing", primary = false }: { label?: string; primary?: boolean }) {
  return (
    <form action={openBillingPortalAction}>
      <FormButton variant="bare" pendingLabel="Opening billing" className={primary ? btnInk : btnLine}>
        {text}
      </FormButton>
    </form>
  );
}

function SubscribeButton() {
  return (
    <form action={startCheckoutAction}>
      <FormButton variant="bare" pendingLabel="Opening checkout" className={btnInk}>
        Subscribe
      </FormButton>
    </form>
  );
}

const Dash = () => <span className="text-ink-faint">&mdash;</span>;

/* ---------- Deployments: cols 1-8, rows 1-2 ---------- */

function DeploymentsPanel({
  deployments,
  running,
  hasPlan,
}: {
  deployments: Deployment[];
  running: number;
  hasPlan: boolean;
}) {
  return (
    <Panel
      id="deployments"
      title="Deployments"
      aside={deployments.length ? `${running} of ${deployments.length} live` : null}
      className="lg:col-span-8 lg:row-span-2"
      foot={
        <p className={cn(detail, "flex w-full flex-wrap gap-x-4 gap-y-1 border-t border-rule pt-4")}>
          <span>Questions about your deployment or bill?</span>
          <Link href="/contact" className={textLink}>
            Contact us
          </Link>
          <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className={textLink}>
            Book a call<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      }
    >
      {deployments.length ? (
        <ul className="-mt-1 divide-y divide-rule">
          {deployments.map((d) => {
            const status = DEPLOYMENT_STATUS[d.status];
            const isLive = d.status === "active";
            return (
              <li
                key={d.id}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
              >
                <Lamp tone={status.tone} />
                <div className="min-w-0">
                  <p className="font-display truncate text-[1.5rem] leading-8 text-ink">{d.name}</p>
                  <p className={cn(detail, "flex flex-wrap gap-x-3")}>
                    <span className="text-ink-soft">{status.label}</span>
                    <span className="truncate">{displayUrl(d.siteUrl)}</span>
                    <span className={nums}>Since {formatShortDate(d.createdAt)}</span>
                  </p>
                </div>
                {isLive ? (
                  <div className="col-start-2 flex gap-2 sm:col-start-auto">
                    <a href={d.consoleUrl} target="_blank" rel="noopener noreferrer" className={btnInk}>
                      Open console<span aria-hidden>&#8599;</span>
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    <a href={d.siteUrl} target="_blank" rel="noopener noreferrer" className={btnLine}>
                      Visit site<span aria-hidden>&#8599;</span>
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </div>
                ) : (
                  <p className={cn(detail, "col-start-2 sm:col-start-auto sm:text-right")}>
                    {deploymentNote(d.status)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex h-full flex-col justify-center py-6">
          <p className="font-display text-[1.5rem] leading-8 text-ink-mute">No deployments yet.</p>
          <p className={cn(detail, "mt-1 max-w-[52ch]")}>
            {hasPlan
              ? "Your deployment will appear here once we’ve set it up, with a link to its console."
              : "Once you subscribe, we set up your deployment and it appears here with a link to its console."}
          </p>
        </div>
      )}
    </Panel>
  );
}

function deploymentNote(status: Deployment["status"]): string {
  switch (status) {
    case "provisioning":
      return "Console opens when setup finishes";
    case "planned":
      return "Setup is scheduled";
    case "suspended":
      return "Paused until billing is resolved";
    case "failed":
      return "We’re looking into it";
    default:
      return "No longer running";
  }
}

/* ---------- Plan: cols 9-12, row 1 ---------- */

function PlanPanel({ overview }: { overview: Overview }) {
  const { subscription: sub, billing, organization } = overview;
  const ended = hasEnded(sub);
  const status = sub ? subscriptionStatus(sub) : null;
  const price = billing?.price ? `${formatMoney(billing.price.amount, billing.price.currency)} / ${billing.price.interval}` : null;

  let line: string;
  if (!sub) line = "No plan yet";
  else if (ended) line = sub.currentPeriodEnd ? `Ended ${formatDate(sub.currentPeriodEnd)}` : "Ended";
  else if (sub.cancelAtPeriodEnd)
    line = sub.currentPeriodEnd ? `Ends ${formatDate(sub.currentPeriodEnd)}` : "Ends at the end of this period";
  else line = price ?? "Billed monthly";

  return (
    <Panel
      id="plan"
      title="Plan"
      aside={
        status ? (
          <span className="inline-flex items-center gap-2">
            <Lamp tone={status.tone} />
            {status.label}
          </span>
        ) : null
      }
      className="lg:col-span-4"
      foot={
        ended ? (
          <>
            <SubscribeButton />
            <Link href="/pricing" className={textLink}>
              See pricing
            </Link>
          </>
        ) : organization?.hasBillingAccount ? (
          <BillingButton />
        ) : null
      }
    >
      <p className={cn(reading, ended && "text-ink-mute")}>{PLAN_NAME}</p>
      <p className={detail}>{line}</p>
    </Panel>
  );
}

/* ---------- Next charge: cols 9-12, row 2 ---------- */

function NextChargePanel({ sub, billing }: { sub: Subscription | null; billing: Billing | null }) {
  const ended = hasEnded(sub);
  const upcoming = billing?.upcoming;
  let value: ReactNode = <Dash />;
  let line = "Nothing scheduled";
  if (sub && !ended && sub.cancelAtPeriodEnd) {
    value = formatMoney(0, upcoming?.currency ?? "usd");
    line = "No further charges";
  } else if (sub && !ended && upcoming) {
    value = formatMoney(upcoming.amount, upcoming.currency);
    line = `On ${formatDate(upcoming.date)}`;
  } else if (sub && !ended && sub.currentPeriodEnd) {
    line = `Renews ${formatDate(sub.currentPeriodEnd)}`;
  }
  return (
    <Panel id="next-charge" title="Next charge" className="lg:col-span-4">
      <p className={reading}>{value}</p>
      <p className={detail}>{line}</p>
    </Panel>
  );
}

/* ---------- Past due: replaces Plan + Next charge, cols 9-12, rows 1-2 ---------- */

function FailedPanel({ sub, billing }: { sub: Subscription; billing: Billing | null }) {
  const open = billing?.invoices.find((i) => i.status === "open");
  const due = open ?? billing?.upcoming ?? null;
  return (
    <section
      role="alert"
      aria-labelledby="failed-h"
      className="order-first flex min-w-0 flex-col bg-gilt-glow p-5 lg:order-none shadow-[inset_0_0_0_1px_var(--gilt)] lg:col-span-4 lg:row-span-2"
    >
      <div className="flex h-5 items-center justify-between gap-3">
        <h2 id="failed-h" className={cn(label, "text-gilt")}>
          Payment failed
        </h2>
        <span className={cn(label, "inline-flex items-center gap-2 tracking-normal normal-case text-ink-soft")}>
          <Lamp tone="attention" />
          {PLAN_NAME}
        </span>
      </div>
      <div className="mt-3 flex-1">
        <p className="font-display text-[1.75rem] leading-9 text-ink">Your last payment didn&rsquo;t go through.</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-5 border-t border-gilt/40 pt-3">
          <div>
            <dt className={label}>Amount due</dt>
            <dd className={reading}>{due ? formatMoney(due.amount, due.currency) : <Dash />}</dd>
          </div>
          <div>
            <dt className={label}>Update by</dt>
            <dd className={reading}>{sub.graceUntil ? formatShortDate(sub.graceUntil).replace(/, \d{4}$/, "") : <Dash />}</dd>
          </div>
        </dl>
        <p className={cn(detail, "mt-2 text-ink-soft")}>
          {sub.graceUntil
            ? `Update your card by ${formatDate(sub.graceUntil)} to keep your deployment running.`
            : "Update your card to keep your deployment running."}
        </p>
      </div>
      <div className="mt-5">
        <BillingButton primary label="Update payment method" />
      </div>
    </section>
  );
}

/* ---------- Card on file: cols 1-3, row 3 ---------- */

function CardPanel({ overview, failing }: { overview: Overview; failing: boolean }) {
  const { billing, organization } = overview;
  const pm = billing?.paymentMethod;
  return (
    <Panel
      id="card"
      title="Card on file"
      className="lg:col-span-3"
      foot={
        organization?.hasBillingAccount && !failing ? <BillingButton label={pm ? "Update card" : "Add a card"} /> : null
      }
    >
      {pm ? (
        <>
          <p className={reading}>
            <span className="text-ink-faint">&bull;&bull;&bull;&bull;</span> {pm.last4}
          </p>
          <p className={cn(detail, nums)}>
            {brandLabel(pm.brand)} &middot; Expires {String(pm.expMonth).padStart(2, "0")}/{String(pm.expYear).slice(-2)}
          </p>
        </>
      ) : (
        <>
          <p className={reading}>
            <Dash />
          </p>
          <p className={detail}>
            {billing === null && organization?.hasBillingAccount ? "Couldn’t load your card right now" : "No card on file"}
          </p>
        </>
      )}
    </Panel>
  );
}

/* ---------- Recent invoices: cols 4-8, row 3 ---------- */

const INVOICE_STATUS: Record<Billing["invoices"][number]["status"], string> = {
  paid: "Paid",
  open: "Due",
  void: "Void",
  uncollectible: "Unpaid",
  draft: "Draft",
};

function InvoicesPanel({ overview }: { overview: Overview }) {
  const { billing, organization } = overview;
  const recent = billing?.invoices.slice(0, 3) ?? [];
  return (
    <Panel
      id="invoices"
      title="Recent invoices"
      aside={billing && billing.invoices.length > 3 ? `Last 3 of ${billing.invoices.length}` : null}
      className="lg:col-span-5"
      foot={
        organization?.hasBillingAccount && recent.length ? (
          <form action={openBillingPortalAction}>
            <FormButton variant="bare" pendingLabel="Opening billing" className={cn(textLink, "cursor-pointer")}>
              All invoices in Manage billing
            </FormButton>
          </form>
        ) : null
      }
    >
      {recent.length ? (
        <table className={cn("w-full text-[13px] leading-5", nums)}>
          <caption className="sr-only">Your three most recent invoices</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Number</th>
              <th scope="col">Status</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {recent.map((inv) => (
              <tr key={inv.id}>
                <td className="py-1.5 pr-3 text-ink-soft">{formatShortDate(inv.date)}</td>
                <td className="hidden py-1.5 pr-3 text-ink-mute sm:table-cell">
                  {inv.url ? (
                    <a href={inv.url} target="_blank" rel="noopener noreferrer" className={textLink}>
                      {inv.number ?? "Invoice"}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    (inv.number ?? "Invoice")
                  )}
                </td>
                <td className={cn("py-1.5 pr-3", inv.status === "open" ? "text-gilt" : "text-ink-mute")}>
                  {INVOICE_STATUS[inv.status]}
                </td>
                <td className="py-1.5 text-right text-ink">{formatMoney(inv.amount, inv.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <p className={reading}>
            <Dash />
          </p>
          <p className={detail}>
            {billing === null && organization?.hasBillingAccount ? "Couldn’t load invoices right now" : "No invoices yet"}
          </p>
        </>
      )}
    </Panel>
  );
}

/* ---------- Team: cols 9-12, row 3 ---------- */

function initials(email: string): string {
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function TeamPanel({ deployments }: { deployments: Deployment[] }) {
  const people = new Map<string, string>();
  for (const d of deployments) for (const m of d.members) if (!people.has(m.email) || m.role === "operator") people.set(m.email, m.role);
  const list = [...people.entries()];
  const shown = list.slice(0, 5);
  const owner = list.find(([, role]) => role === "operator");
  return (
    <Panel id="team" title="Team" className="lg:col-span-4">
      {list.length ? (
        <>
          <div className="flex items-center gap-4">
            <p className={reading}>{list.length}</p>
            <ul className="flex -space-x-1.5" aria-label="People with access">
              {shown.map(([email, role]) => (
                <li
                  key={email}
                  title={`${email} · ${roleLabel(role)}`}
                  className="grid size-8 place-items-center rounded-full bg-paper-warm text-[11px] font-medium text-ink-soft ring-2 ring-paper light:ring-white"
                >
                  <span aria-hidden>{initials(email)}</span>
                  <span className="sr-only">
                    {email}, {roleLabel(role)}
                  </span>
                </li>
              ))}
              {list.length > shown.length ? (
                <li className={cn("grid size-8 place-items-center rounded-full text-[11px] text-ink-mute", nums)}>
                  +{list.length - shown.length}
                </li>
              ) : null}
            </ul>
          </div>
          <p className={cn(detail, "truncate")}>
            {list.length === 1 ? "person has access" : "people have access"}
            {owner ? ` · Owner ${owner[0]}` : ""}
          </p>
        </>
      ) : (
        <>
          <p className={reading}>
            <Dash />
          </p>
          <p className={detail}>People appear here once a deployment is set up</p>
        </>
      )}
    </Panel>
  );
}

/* ---------- Account: full width, row 4 ---------- */

function AccountPanel({ user }: { user: Overview["user"] }) {
  return (
    <section aria-labelledby="account-h" className="bg-paper p-5 lg:col-span-12 light:bg-white">
      <h2 id="account-h" className={cn(label, "h-5")}>
        Your login
      </h2>
      <div className="mt-3 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <dl className="contents">
          <div className="min-w-0 lg:col-span-3">
            <dt className={detail}>Name</dt>
            <dd className="truncate text-[15px] leading-6 text-ink">{user.name || <Dash />}</dd>
          </div>
          <div className="min-w-0 lg:col-span-4">
            <dt className={detail}>Email</dt>
            <dd className="truncate text-[15px] leading-6 text-ink">{user.email}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2 lg:col-span-5 lg:justify-end">
          <Link href="/reset-password" className={btnLine}>
            Change password
          </Link>
          <form action={signOutEverywhereAction}>
            <FormButton variant="bare" pendingLabel="Signing out" className={btnLine}>
              Sign out everywhere
            </FormButton>
          </form>
          <form action={logOutAction}>
            <button type="submit" className={btnInk}>
              Log out
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
