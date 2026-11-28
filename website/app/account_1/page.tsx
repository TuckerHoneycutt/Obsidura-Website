import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { FormButton } from "@/components/account/form-button";
import { signOutEverywhereAction, updateNameAction } from "@/lib/account/actions";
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
  numerals,
  PLAN_NAME,
  roleLabel,
  subscriptionStatus,
  type Billing,
  type Deployment,
  type Overview,
  type Subscription,
  type Tone,
} from "../account/ui";

export const metadata: Metadata = {
  title: "Your account - Obsidura",
  robots: { index: false, follow: false },
};

const inter = Inter({ subsets: ["latin"], display: "swap" });

// "Deployment first": the page opens on the customer's own Pantheon, set as an engraved nameplate.
// Everything else (plan, card, team) sits underneath as a quiet strip and folded detail sections.

const caps = "text-[11px] leading-4 font-semibold tracking-[0.2em] uppercase";
const engraved = "[text-shadow:0_1px_0_rgb(0_0_0/0.55)] light:[text-shadow:0_1px_0_rgb(255_255_255/0.95)]";
const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-[3px] font-medium whitespace-nowrap transition-colors disabled:cursor-wait disabled:opacity-50";
const btnPrimary = cn(btn, "h-11 px-5 text-[15px] bg-ink text-paper hover:bg-ink-soft");
const btnSecondary = cn(
  btn,
  "h-11 px-5 text-[15px] text-ink shadow-[inset_0_0_0_1px_var(--rule)] hover:shadow-[inset_0_0_0_1px_var(--ink-mute)]",
);
const btnSmall = "h-9 px-3.5 text-[13px]";
const quiet =
  "cursor-pointer text-[13px] text-ink-soft underline decoration-rule underline-offset-4 transition-colors hover:text-ink hover:decoration-ink disabled:cursor-wait";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { overview, checkout, notice } = await loadPortal(await searchParams, "/account_1");
  const { user, organization, subscription, deployments, billing } = overview;

  const failing = subscription?.status === "past_due" || subscription?.status === "unpaid";
  const live = !!subscription && ["active", "trialing"].includes(subscription.status);
  // The primary plate: the first live deployment, else the first one at all.
  const primary = deployments.find((d) => d.status === "active") ?? deployments[0];
  const others = deployments.filter((d) => d !== primary);

  return (
    <main
      id="content"
      tabIndex={-1}
      className={cn(inter.className, "flex flex-1 justify-center px-5 pt-10 pb-24 sm:px-8 sm:pt-14")}
    >
      <div className="w-full max-w-5xl">
        <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h1 className={cn(caps, "text-ink-mute")}>
            <span className="text-ink-soft">{organization?.name ?? "Your account"}</span>
            <span aria-hidden> &middot; </span>
            Account
          </h1>
          <p className="text-[13px] text-ink-mute">
            Signed in as <span className="text-ink-soft">{user.email}</span>
          </p>
        </header>

        <div className="mt-6 grid gap-3">
          {notice === "test-billing" ? (
            <Note>This is the test account, so billing isn&rsquo;t connected to Stripe.</Note>
          ) : null}
          {checkout === "success" ? (
            <Note>
              {live
                ? "Checkout complete. Your plan is active."
                : "Checkout complete. Your plan will show here in a moment; refresh the page if it doesn't."}
            </Note>
          ) : null}
          {failing ? <PaymentFailed graceUntil={subscription.graceUntil} /> : null}
        </div>

        <section aria-label="Your deployments" className="mt-4">
          {primary ? (
            <Nameplate deployment={primary} subscription={subscription} large />
          ) : (
            <ArrivingPlate overview={overview} />
          )}
          {others.length ? (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {others.map((d) => (
                <Nameplate key={d.id} deployment={d} subscription={subscription} />
              ))}
            </div>
          ) : null}
        </section>

        <AccountStrip overview={overview} />

        <div className="mt-10 border-t border-rule">
          <Fold title="Billing and invoices" summary={billingSummary(subscription, billing)}>
            <BillingDetail overview={overview} />
          </Fold>
          <Fold title="Team" summary={teamSummary(deployments)}>
            <TeamDetail deployments={deployments} />
          </Fold>
          <Fold title="Settings" summary="Name, email, password and sessions">
            <SettingsDetail overview={overview} />
          </Fold>
        </div>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ Nameplates */

/** The plate itself: a warm panel with an inset gilt hairline and four small screw heads. */
function Plate({ large = false, dashed = false, children }: { large?: boolean; dashed?: boolean; children: ReactNode }) {
  return (
    <div className="rounded-[4px] border border-rule bg-paper-warm p-1.5 shadow-[0_1px_0_rgb(255_255_255/0.04)_inset,0_18px_40px_-28px_rgb(0_0_0/0.6)] light:bg-white light:shadow-[0_18px_40px_-30px_rgb(0_0_0/0.25)] sm:p-2">
      <div
        className={cn(
          "relative rounded-[2px] border border-gilt/45",
          dashed && "border-dashed",
          large ? "px-5 py-8 sm:px-12 sm:py-12" : "px-5 py-6 sm:px-7",
        )}
      >
        <Screw className="top-2 left-2" />
        <Screw className="top-2 right-2" />
        <Screw className="bottom-2 left-2" />
        <Screw className="right-2 bottom-2" />
        {children}
      </div>
    </div>
  );
}

function Screw({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute flex size-[7px] items-center justify-center rounded-full border border-gilt/50 bg-paper",
        className,
      )}
    >
      <span className="h-px w-[5px] rotate-45 bg-gilt/60" />
    </span>
  );
}

function Lamp({ tone, pulse = false }: { tone: Tone; pulse?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2.5 shrink-0 rounded-full",
        tone === "ok" && "bg-ok shadow-[0_0_0_3px_var(--ok-wash),0_0_14px_var(--ok)]",
        tone === "attention" && "bg-gilt shadow-[0_0_0_3px_var(--gilt-glow),0_0_14px_var(--gilt)]",
        tone === "neutral" && "bg-ink-faint shadow-[0_0_0_3px_var(--rule)]",
        pulse && "motion-safe:animate-pulse",
      )}
    />
  );
}

function ExternalLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span aria-hidden>&#8599;</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** What a deployment that isn't live says in place of its buttons. */
function stateLine(d: Deployment, sub: Subscription | null): string | null {
  const failing = sub?.status === "past_due" || sub?.status === "unpaid";
  switch (d.status) {
    case "active":
      return null;
    case "provisioning":
      return "Being set up. Its console opens from here once it's ready.";
    case "planned":
      return "Scheduled to be set up.";
    case "suspended":
      if (failing) return "Suspended after a failed payment. Update your payment method to bring it back.";
      if (hasEnded(sub)) return `Suspended because your plan ended${sub?.currentPeriodEnd ? ` on ${formatDate(sub.currentPeriodEnd)}` : ""}.`;
      return "Suspended. Contact us to bring it back.";
    case "failed":
      return "Something went wrong setting this up. Contact us and we'll sort it out with you.";
    case "deprovisioned":
      return "Removed.";
  }
}

function Nameplate({
  deployment: d,
  subscription,
  large = false,
}: {
  deployment: Deployment;
  subscription: Subscription | null;
  large?: boolean;
}) {
  const status = DEPLOYMENT_STATUS[d.status];
  const line = stateLine(d, subscription);
  const people = d.members.length;
  const failing = subscription?.status === "past_due" || subscription?.status === "unpaid";
  const headingId = `plate-${d.id}`;

  return (
    <Plate large={large}>
      <article aria-labelledby={headingId}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className={cn(caps, "text-gilt")}>Pantheon{large ? "" : " · Deployment"}</p>
          <p className="inline-flex items-center gap-2.5 text-[13px] text-ink-soft">
            <Lamp tone={status.tone} pulse={d.status === "provisioning"} />
            {status.label}
          </p>
        </div>

        <h2
          id={headingId}
          className={cn(
            "font-display mt-4 font-normal break-words text-ink",
            engraved,
            large
              ? "text-[clamp(2.75rem,9vw,5.75rem)] leading-[0.95] tracking-[-0.01em]"
              : "text-[2.25rem] leading-none",
          )}
        >
          {d.name}
        </h2>

        <p className={cn("mt-3 break-all text-ink-mute", large ? "text-[15px] sm:text-[16px]" : "text-[13px]")}>
          {d.status === "active" ? (
            <a
              href={d.siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-transparent underline-offset-4 transition-colors hover:text-ink hover:decoration-ink-mute"
            >
              {displayUrl(d.siteUrl)}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            displayUrl(d.siteUrl)
          )}
        </p>

        <div aria-hidden className={cn("h-px bg-gradient-to-r from-gilt/50 via-gilt/25 to-transparent", large ? "mt-8" : "mt-5")} />

        <div
          className={cn(
            "flex flex-col gap-5",
            large ? "mt-7 sm:flex-row sm:items-center sm:justify-between" : "mt-4",
          )}
        >
          {d.status === "active" ? (
            <div className="flex flex-wrap gap-2.5">
              <ExternalLink href={d.consoleUrl} className={cn(btnPrimary, !large && btnSmall)}>
                Open console
              </ExternalLink>
              <ExternalLink href={d.siteUrl} className={cn(btnSecondary, !large && btnSmall)}>
                Visit site
              </ExternalLink>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="max-w-[56ch] text-[14px] text-ink-soft">{line}</p>
              {d.status === "suspended" && failing ? (
                <BillingButton label="Update payment method" primary small={!large} />
              ) : d.status === "suspended" && hasEnded(subscription) ? (
                <SubscribeButton small={!large} />
              ) : d.status === "suspended" || d.status === "failed" ? (
                <a href="/contact" className={cn(btnSecondary, btnSmall)}>
                  Contact us
                </a>
              ) : null}
            </div>
          )}

          <dl className={cn("flex flex-wrap gap-x-6 gap-y-2 text-[12px] text-ink-mute", numerals)}>
            {d.hostName ? (
              <div className="flex gap-1.5">
                <dt>Host</dt>
                <dd className="text-ink-soft">{d.hostName}</dd>
              </div>
            ) : null}
            <div className="flex gap-1.5">
              <dt>Since</dt>
              <dd className="text-ink-soft">{formatShortDate(d.createdAt)}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>People</dt>
              <dd className="text-ink-soft">{people}</dd>
            </div>
          </dl>
        </div>
      </article>
    </Plate>
  );
}

/** No deployment yet: a blank plate waiting for its name. */
function ArrivingPlate({ overview }: { overview: Overview }) {
  const { organization, subscription } = overview;
  const subscribed = !!subscription && !hasEnded(subscription);
  return (
    <Plate large dashed>
      <article aria-labelledby="plate-arriving">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className={cn(caps, "text-gilt")}>Pantheon</p>
          <p className="inline-flex items-center gap-2.5 text-[13px] text-ink-mute">
            <Lamp tone="neutral" />
            {subscribed ? "Arriving soon" : "Not set up yet"}
          </p>
        </div>
        <h2
          id="plate-arriving"
          className={cn(
            "font-display mt-4 text-[clamp(2.5rem,8vw,5rem)] leading-[0.95] font-normal break-words text-ink-faint italic",
            engraved,
          )}
        >
          {organization?.name ?? "Your Pantheon"}
        </h2>
        <p className="mt-4 max-w-[52ch] text-[15px] text-ink-soft">
          {subscribed
            ? "Your deployment is on its way. Book an onboarding call and we'll set it up with you; its address and console will appear on this plate."
            : `Your deployment will live here. Subscribe to ${PLAN_NAME}, then book an onboarding call and we'll set it up with you.`}
        </p>
        <div aria-hidden className="mt-8 h-px bg-gradient-to-r from-gilt/50 via-gilt/25 to-transparent" />
        <div className="mt-7 flex flex-wrap gap-2.5">
          <ExternalLink href={BOOKING_URL} className={subscribed ? btnPrimary : btnSecondary}>
            Book an onboarding call
          </ExternalLink>
          {!subscribed && organization ? <SubscribeButton /> : null}
          {!subscribed && !organization ? (
            <a href="/pricing" className={btnPrimary}>
              See the plan
            </a>
          ) : null}
        </div>
      </article>
    </Plate>
  );
}

/* ------------------------------------------------------------------ Account strip */

function AccountStrip({ overview }: { overview: Overview }) {
  const { organization, subscription, billing, deployments } = overview;
  const card = billing?.paymentMethod;
  const people = uniqueMembers(deployments).length;

  return (
    <section
      aria-label="Account summary"
      className="mt-10 flex flex-col gap-5 border-y border-rule py-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <dl className={cn("grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-8", numerals)}>
        <StripItem label="Plan">{planValue(subscription)}</StripItem>
        <StripItem label={nextLabel(subscription)}>{nextValue(subscription, billing)}</StripItem>
        <StripItem label="Card">
          {card ? (
            <>
              {brandLabel(card.brand)} &bull;&bull;&bull;&bull; {card.last4}
            </>
          ) : (
            <span className="text-ink-mute">None on file</span>
          )}
        </StripItem>
        <StripItem label="Team">
          {people ? (people === 1 ? "1 person" : `${people} people`) : <span className="text-ink-mute">Nobody yet</span>}
        </StripItem>
      </dl>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {organization?.hasBillingAccount ? <BillingButton quietStyle label="Manage billing" /> : null}
        <a href="/reset-password" className={quiet}>
          Change password
        </a>
        <form action={logOutAction}>
          <button type="submit" className={cn(btn, btnSmall, "cursor-pointer text-ink shadow-[inset_0_0_0_1px_var(--rule)] hover:shadow-[inset_0_0_0_1px_var(--ink-mute)]")}>
            Log out
          </button>
        </form>
      </div>
    </section>
  );
}

function StripItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] tracking-[0.08em] text-ink-mute uppercase">{label}</dt>
      <dd className="mt-1 text-[14px] text-ink">{children}</dd>
    </div>
  );
}

function planValue(sub: Subscription | null): ReactNode {
  if (!sub) return <span className="text-ink-mute">No plan</span>;
  const status = subscriptionStatus(sub);
  if (status.label === "Active") return PLAN_NAME;
  return (
    <>
      {PLAN_NAME}{" "}
      <span className={status.tone === "attention" ? "text-gilt" : "text-ink-mute"}>&middot; {status.label}</span>
    </>
  );
}

function nextLabel(sub: Subscription | null): string {
  if (sub?.cancelAtPeriodEnd && !hasEnded(sub)) return "Ends";
  if (hasEnded(sub) && sub) return "Ended";
  return "Next charge";
}

function nextValue(sub: Subscription | null, billing: Billing | null): ReactNode {
  if (sub && hasEnded(sub)) return sub.currentPeriodEnd ? formatShortDate(sub.currentPeriodEnd) : "—";
  if (sub?.cancelAtPeriodEnd) return sub.currentPeriodEnd ? formatShortDate(sub.currentPeriodEnd) : "—";
  if (billing?.upcoming)
    return `${formatMoney(billing.upcoming.amount, billing.upcoming.currency)} on ${formatShortDate(billing.upcoming.date)}`;
  if (sub?.currentPeriodEnd) return formatShortDate(sub.currentPeriodEnd);
  return <span className="text-ink-mute">None</span>;
}

/* ------------------------------------------------------------------ Folded details */

function Fold({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  return (
    <details className="group border-b border-rule">
      <summary className="flex cursor-pointer list-none items-center gap-4 py-5 [&::-webkit-details-marker]:hidden">
        <span className="font-display text-[1.6rem] leading-tight text-ink">{title}</span>
        <span className="hidden min-w-0 truncate text-[13px] text-ink-mute sm:inline">{summary}</span>
        <span
          aria-hidden
          className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-full text-ink-mute shadow-[inset_0_0_0_1px_var(--rule)] transition-transform group-open:rotate-45 group-hover:text-ink motion-reduce:transition-none"
        >
          +
        </span>
      </summary>
      <div className="pb-8">{children}</div>
    </details>
  );
}

function billingSummary(sub: Subscription | null, billing: Billing | null): string {
  const n = billing?.invoices.length ?? 0;
  const plan = sub ? `${PLAN_NAME}, ${subscriptionStatus(sub).label.toLowerCase()}` : "No plan";
  return n ? `${plan} · ${n} ${n === 1 ? "invoice" : "invoices"}` : plan;
}

function uniqueMembers(deployments: Deployment[]) {
  const seen = new Map<string, string>();
  for (const d of deployments) for (const m of d.members) if (!seen.has(m.email)) seen.set(m.email, m.role);
  return [...seen].map(([email, role]) => ({ email, role }));
}

function teamSummary(deployments: Deployment[]): string {
  const n = uniqueMembers(deployments).length;
  if (!deployments.length) return "Nobody yet";
  return `${n === 1 ? "1 person" : `${n} people`} with access`;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
      <dt className="text-[13px] text-ink-mute">{label}</dt>
      <dd className="min-w-0 text-[14px] break-words text-ink">{children}</dd>
    </div>
  );
}

const INVOICE_STATUS: Record<Billing["invoices"][number]["status"], string> = {
  paid: "Paid",
  open: "Unpaid",
  void: "Void",
  uncollectible: "Uncollectible",
  draft: "Draft",
};

function BillingDetail({ overview }: { overview: Overview }) {
  const { organization, subscription, billing } = overview;
  const price = billing?.price;
  const card = billing?.paymentMethod;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div>
        <dl className={cn("divide-y divide-rule", numerals)}>
          <Row label="Plan">{subscription ? PLAN_NAME : "No plan"}</Row>
          <Row label="Price">
            {price ? `${formatMoney(price.amount, price.currency)} per ${price.interval}` : "Billed monthly"}
          </Row>
          {subscription?.currentPeriodEnd && !hasEnded(subscription) ? (
            <Row label={subscription.cancelAtPeriodEnd ? "Ends on" : "Renews on"}>
              {formatDate(subscription.currentPeriodEnd)}
            </Row>
          ) : null}
          <Row label="Card">
            {card
              ? `${brandLabel(card.brand)} ending ${card.last4}, expires ${String(card.expMonth).padStart(2, "0")}/${card.expYear}`
              : "None on file"}
          </Row>
          <Row label="Billing email">{billing?.billingEmail ?? overview.user.email}</Row>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {organization?.hasBillingAccount ? <BillingButton label="Manage billing" small /> : null}
          {organization && hasEnded(subscription) ? <SubscribeButton small /> : null}
        </div>
        {organization?.hasBillingAccount ? (
          <p className="mt-3 max-w-[44ch] text-[12px] text-ink-mute">
            Change your card, billing email or plan in Stripe&rsquo;s billing page.
          </p>
        ) : null}
      </div>

      <div>
        <h3 className={cn(caps, "text-ink-mute")}>Invoices</h3>
        {billing?.invoices.length ? (
          <ul className={cn("mt-3 divide-y divide-rule border-t border-rule", numerals)}>
            {billing.invoices.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-3 text-[14px]">
                <span className="w-28 text-ink">{formatShortDate(inv.date)}</span>
                <span className="w-16 text-ink-soft">{formatMoney(inv.amount, inv.currency)}</span>
                <span className={cn("w-24", inv.status === "open" ? "text-gilt" : "text-ink-mute")}>
                  {INVOICE_STATUS[inv.status]}
                </span>
                <span className="hidden text-[12px] text-ink-faint sm:inline">{inv.number}</span>
                <span className="ml-auto flex gap-4">
                  {inv.url ? (
                    <ExternalLink href={inv.url} className={quiet}>
                      View
                    </ExternalLink>
                  ) : null}
                  {inv.pdf ? (
                    <ExternalLink href={inv.pdf} className={quiet}>
                      PDF
                    </ExternalLink>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-[14px] text-ink-mute">
            {billing ? "No invoices yet." : "Invoices will appear here after your first payment."}
          </p>
        )}
      </div>
    </div>
  );
}

function TeamDetail({ deployments }: { deployments: Deployment[] }) {
  if (!deployments.length)
    return <p className="text-[14px] text-ink-mute">Once your deployment is set up, the people with access appear here.</p>;
  return (
    <div className="grid gap-8 md:grid-cols-2">
      {deployments.map((d) => (
        <div key={d.id}>
          <h3 className="font-display text-[1.25rem] text-ink">{d.name}</h3>
          {d.members.length ? (
            <ul className="mt-2 divide-y divide-rule border-t border-rule">
              {d.members.map((m) => (
                <li key={m.email} className="flex items-center justify-between gap-4 py-2.5 text-[14px]">
                  <span className="min-w-0 truncate text-ink">{m.email}</span>
                  <span className="shrink-0 text-[12px] text-ink-mute">{roleLabel(m.role)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[14px] text-ink-mute">Nobody yet.</p>
          )}
        </div>
      ))}
      <p className="text-[13px] text-ink-mute md:col-span-2">
        To add or remove people, open the deployment&rsquo;s console.
      </p>
    </div>
  );
}

function SettingsDetail({ overview }: { overview: Overview }) {
  const { user } = overview;
  return (
    <div className="max-w-2xl">
      <form action={updateNameAction} className="grid gap-x-6 gap-y-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
        <label htmlFor="a1-name" className="text-[13px] text-ink-mute">
          Name
        </label>
        <div className="flex flex-wrap gap-2.5">
          <input
            id="a1-name"
            name="name"
            defaultValue={user.name ?? ""}
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            className="h-9 min-w-0 flex-1 rounded-[3px] bg-paper px-3 text-[14px] text-ink shadow-[inset_0_0_0_1px_var(--rule)] focus:shadow-[inset_0_0_0_1px_var(--ink-mute)] light:bg-white"
          />
          <FormButton variant="bare" pendingLabel="Saving" className={cn(btnSecondary, btnSmall)}>
            Save
          </FormButton>
        </div>
      </form>
      <dl className="mt-3 divide-y divide-rule border-t border-rule">
        <Row label="Email">{user.email}</Row>
        <Row label="Password">
          <a href="/reset-password" className={quiet}>
            Change password
          </a>
        </Row>
        <Row label="Sessions">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-ink-soft">Log out on every device, including this one.</span>
            <form action={signOutEverywhereAction}>
              <button type="submit" className={quiet}>
                Sign out everywhere
              </button>
            </form>
          </div>
        </Row>
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------ Shared bits */

function BillingButton({
  label,
  primary = false,
  small = false,
  quietStyle = false,
}: {
  label: string;
  primary?: boolean;
  small?: boolean;
  quietStyle?: boolean;
}) {
  return (
    <form action={openBillingPortalAction}>
      <FormButton
        variant="bare"
        pendingLabel="Opening billing"
        className={quietStyle ? quiet : cn(primary ? btnPrimary : btnSecondary, small && btnSmall)}
      >
        {label}
      </FormButton>
    </form>
  );
}

function SubscribeButton({ small = false }: { small?: boolean }) {
  return (
    <form action={startCheckoutAction}>
      <FormButton variant="bare" pendingLabel="Opening checkout" className={cn(btnPrimary, small && btnSmall)}>
        Subscribe
      </FormButton>
    </form>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-[3px] bg-paper-warm px-4 py-3 text-[14px] text-ink-soft">
      {children}
    </p>
  );
}

function PaymentFailed({ graceUntil }: { graceUntil: Date | null }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-4 rounded-[4px] border border-gilt bg-gilt-glow px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
    >
      <div className="flex gap-3.5">
        <span className="mt-1.5">
          <Lamp tone="attention" />
        </span>
        <div>
          <p className="text-[15px] font-medium text-ink">Your last payment didn&rsquo;t go through.</p>
          <p className="mt-0.5 text-[14px] text-ink-soft">
            {graceUntil
              ? `Update your card by ${formatDate(graceUntil)} to keep your deployment running.`
              : "Update your card to keep your deployment running."}
          </p>
        </div>
      </div>
      <BillingButton label="Update payment method" primary small />
    </div>
  );
}
