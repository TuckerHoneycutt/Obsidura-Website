import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { FormButton } from "@/components/account/form-button";
import type { AccountOverview } from "@/lib/account/data";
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
  hasEnded,
  numerals,
  PLAN_NAME,
  roleLabel,
  subscriptionStatus,
} from "../account/ui";
import { buildHistory, failingPayment, type HistoryEvent, monthKey, monthLabel, type Tone, weekday } from "./events";

export const metadata: Metadata = {
  title: "Account history - Obsidura",
  robots: { index: false, follow: false },
};

const inter = Inter({ subsets: ["latin"], display: "swap" });

// Local dress: squared hairline buttons, small caps labels, lining serif figures.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt";
const btn = cn(
  "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[3px] px-3.5 text-[13.5px] font-medium whitespace-nowrap transition-colors disabled:cursor-wait disabled:opacity-50",
  focus
);
const btnSolid = cn(btn, "bg-ink text-paper hover:bg-ink-soft");
const btnLine = cn(btn, "border border-rule text-ink hover:border-ink-mute");
const label = "text-[11px] leading-4 font-semibold tracking-[0.14em] text-ink-mute uppercase";
const figure = cn("font-display", numerals);
const textLink = cn("rounded-sm text-ink underline decoration-rule underline-offset-4 hover:decoration-ink", focus);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { overview, checkout, notice } = await loadPortal(await searchParams, "/account_2");
  const { user, organization } = overview;
  const now = new Date();
  const history = buildHistory(overview, now);

  return (
    <main
      id="content"
      tabIndex={-1}
      className={cn(inter.className, "flex flex-1 justify-center px-5 pt-12 pb-24 sm:px-8 sm:pt-16")}
    >
      <div className="w-full max-w-[52rem]">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <p className={label}>Account history</p>
            <h1 className="font-display mt-3 text-[2.5rem] leading-[1.05] font-normal tracking-tight break-words text-ink sm:text-[3rem]">
              {organization?.name ?? "Your account"}
            </h1>
            <p className="mt-2 text-[13px] text-ink-mute">
              {user.name ? `${user.name} · ` : ""}
              <span className="text-ink-soft">{user.email}</span>
            </p>
          </div>
          <form action={logOutAction}>
            <button type="submit" className={btnLine}>
              Log out
            </button>
          </form>
        </header>

        {notice === "test-billing" || checkout === "success" ? (
          <p role="status" className="mt-8 border-l-2 border-ink-mute py-1 pl-4 text-[14px] text-ink-soft">
            {notice === "test-billing"
              ? "This is the test account, so billing isn't connected to Stripe."
              : overview.subscription && !hasEnded(overview.subscription)
                ? "Checkout complete. Your plan is active."
                : "Checkout complete. Your plan will show here in a moment; refresh the page if it doesn't."}
          </p>
        ) : null}

        <Now overview={overview} />

        <section aria-labelledby="history-heading" className="mt-16">
          <div className="flex items-baseline justify-between gap-4 border-b border-rule pb-3">
            <h2 id="history-heading" className="font-display text-[1.75rem] leading-tight font-normal text-ink">
              Record
            </h2>
            <p className="text-[13px] text-ink-mute">Newest first. Dashed entries haven&rsquo;t happened yet.</p>
          </div>
          <Timeline events={history} now={now} />
        </section>

        <Details overview={overview} />
      </div>
    </main>
  );
}

/* ---------- Now: the pinned block ---------- */

function Now({ overview }: { overview: AccountOverview }) {
  const { subscription: sub, billing, deployments } = overview;
  const failing = failingPayment(overview);
  const noPlan = hasEnded(sub);
  const status = sub ? subscriptionStatus(sub) : null;
  const live = deployments.filter((d) => d.status === "active");
  const others = deployments.filter((d) => d.status !== "active" && d.status !== "deprovisioned");
  const price = billing?.price ? `${formatMoney(billing.price.amount, billing.price.currency)} a ${billing.price.interval}` : "Billed monthly";

  return (
    <section aria-labelledby="now-heading" className="mt-10 border-y border-ink">
      <h2 id="now-heading" className="sr-only">
        Now
      </h2>

      {failing ? (
        <div
          role="alert"
          className="-mx-5 flex flex-col gap-4 border-b border-gilt bg-gilt-glow px-5 py-5 sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <div>
            <p className={cn(label, "text-gilt")}>Payment failed</p>
            <p className="font-display mt-1.5 text-[1.5rem] leading-snug text-ink">
              Your last payment didn&rsquo;t go through.
            </p>
            <p className="mt-1 text-[14px] text-ink-soft">
              {sub?.graceUntil
                ? `Update your card by ${formatDate(sub.graceUntil)} to keep your deployment running.`
                : "Update your card to keep your deployment running."}
            </p>
          </div>
          <BillingButton primary label="Update payment method" />
        </div>
      ) : null}

      <dl className="grid gap-px sm:grid-cols-[1.2fr_1fr]">
        <div className="py-6 sm:pr-8">
          <dt className={label}>Plan</dt>
          <dd className="mt-2">
            <p className="font-display text-[1.75rem] leading-tight text-ink">{noPlan ? "No plan" : PLAN_NAME}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[14px] text-ink-soft">
              {status && !noPlan ? (
                <>
                  <Dot tone={status.tone} />
                  {status.label}
                  <span className="text-ink-faint">·</span>
                  {price}
                </>
              ) : sub ? (
                <>
                  <Dot tone="neutral" />
                  {sub.currentPeriodEnd ? `Ended ${formatDate(sub.currentPeriodEnd)}` : "Ended"}
                </>
              ) : (
                `${PLAN_NAME}, ${price.toLowerCase()}. Subscribe to get your deployment set up.`
              )}
            </p>
          </dd>
        </div>
        <div className="border-t border-rule py-6 sm:border-t-0 sm:border-l sm:pl-8">
          <dt className={label}>
            {failing ? "Next attempt" : sub?.cancelAtPeriodEnd && !noPlan ? "Plan ends" : "Next charge"}
          </dt>
          <dd className="mt-2">
            {noPlan ? (
              <p className="text-[14px] text-ink-mute">Nothing scheduled.</p>
            ) : sub?.cancelAtPeriodEnd && sub.currentPeriodEnd ? (
              <p className={cn(figure, "text-[1.75rem] leading-tight text-ink")}>{formatDate(sub.currentPeriodEnd)}</p>
            ) : billing?.upcoming ? (
              <>
                <p className={cn(figure, "text-[1.75rem] leading-tight text-ink")}>
                  {formatMoney(billing.upcoming.amount, billing.upcoming.currency)}
                </p>
                <p className="mt-1.5 text-[14px] text-ink-soft">
                  {formatDate(billing.upcoming.date)}
                  {billing.paymentMethod ? ` · card ending ${billing.paymentMethod.last4}` : ""}
                </p>
              </>
            ) : sub?.currentPeriodEnd ? (
              <p className={cn(figure, "text-[1.75rem] leading-tight text-ink")}>{formatDate(sub.currentPeriodEnd)}</p>
            ) : (
              <p className="text-[14px] text-ink-mute">Not available right now.</p>
            )}
          </dd>
        </div>
      </dl>

      {noPlan ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-rule py-5">
          <form action={startCheckoutAction}>
            <FormButton variant="bare" pendingLabel="Opening checkout" className={btnSolid}>
              Subscribe
            </FormButton>
          </form>
          <Link href="/pricing" className={btnLine}>
            See pricing
          </Link>
          {overview.organization?.hasBillingAccount ? <BillingButton label="Billing history" /> : null}
        </div>
      ) : null}

      {live.length || others.length ? (
        <ul className="divide-y divide-rule border-t border-rule">
          {[...live, ...others].map((d) => {
            const st = DEPLOYMENT_STATUS[d.status];
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
                  <p className="flex items-center gap-2 text-[15px] font-medium text-ink">
                    <Dot tone={st.tone} />
                    {d.name}
                    <span className="text-[13px] font-normal text-ink-mute">{st.label}</span>
                  </p>
                  <p className="mt-0.5 truncate pl-3.5 text-[13px] text-ink-mute">{displayUrl(d.siteUrl)}</p>
                </div>
                {d.status === "active" ? (
                  <div className="flex gap-2">
                    <External href={d.consoleUrl} className={btnSolid}>
                      Open console
                    </External>
                    <External href={d.siteUrl} className={btnLine}>
                      Visit site
                    </External>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : !noPlan ? (
        <p className="border-t border-rule py-4 text-[14px] text-ink-mute">
          No deployments yet. We&rsquo;ll set yours up and it will appear here.
        </p>
      ) : null}
    </section>
  );
}

/* ---------- The timeline ---------- */

type Row =
  | { kind: "month"; key: string; label: string; upcoming: boolean }
  | { kind: "today"; date: Date }
  | { kind: "event"; event: HistoryEvent };

function rows(events: HistoryEvent[], now: Date): Row[] {
  const upcoming = events.filter((e) => e.upcoming);
  const past = events.filter((e) => !e.upcoming);
  const out: Row[] = [];
  let month = "";
  const header = (d: Date, isUpcoming: boolean) => {
    const k = monthKey(d);
    if (k !== month) {
      month = k;
      out.push({ kind: "month", key: k, label: monthLabel(d), upcoming: isUpcoming });
    }
  };
  for (const e of upcoming) {
    header(e.date, true);
    out.push({ kind: "event", event: e });
  }
  header(now, false);
  out.push({ kind: "today", date: now });
  for (const e of past) {
    header(e.date, false);
    out.push({ kind: "event", event: e });
  }
  return out;
}

const grid = "grid grid-cols-[3.25rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)]";
const dateCell = "pr-4 text-right sm:pr-7";
// The spine: a single hairline the entries hang off; dashed where things haven't happened yet.
const spine = (upcoming: boolean) =>
  cn("relative border-l pl-6 sm:pl-8", upcoming ? "border-dashed border-ink-faint" : "border-rule");

function Timeline({ events, now }: { events: HistoryEvent[]; now: Date }) {
  const list = rows(events, now);
  return (
    <ol className="pt-6">
      {list.map((row, i) => {
        if (row.kind === "month") {
          return (
            <li key={`m-${row.key}-${i}`} className={grid}>
              <div className={dateCell} />
              <div className={cn(spine(row.upcoming), "pt-1 pb-5")}>
                <span aria-hidden className="absolute top-[0.95rem] -left-px h-px w-3 bg-ink-mute sm:w-4" />
                <h3 className={cn(label, row.upcoming ? "text-ink-faint" : "text-ink-soft")}>{row.label}</h3>
              </div>
            </li>
          );
        }
        if (row.kind === "today") {
          return (
            <li key="today" className={grid}>
              <div className={cn(dateCell, "pt-1")}>
                <p className={cn(label, "text-gilt")}>Today</p>
              </div>
              <div className="relative border-l border-rule pb-8 pl-6 sm:pl-8">
                <span aria-hidden className="absolute top-[0.55rem] -left-[5px] size-[9px] rounded-full bg-gilt" />
                <span aria-hidden className="absolute top-[0.8rem] left-3 right-0 h-px bg-gilt/50" />
                <p className="relative inline-block bg-paper pr-3 text-[13px] text-ink-soft">
                  <span className={numerals}>{formatDate(row.date)}</span>
                </p>
              </div>
            </li>
          );
        }
        return <Entry key={row.event.id} event={row.event} last={i === list.length - 1} />;
      })}
    </ol>
  );
}

function Entry({ event: e, last }: { event: HistoryEvent; last: boolean }) {
  const ghost = e.upcoming;
  return (
    <li className={grid}>
      <div className={dateCell}>
        <time dateTime={e.date.toISOString()} className="block">
          <span
            className={cn(
              figure,
              "block text-[1.75rem] leading-none sm:text-[2rem]",
              ghost ? "text-ink-mute" : "text-ink"
            )}
          >
            {e.date.getUTCDate()}
          </span>
          <span className="mt-1 block text-[11px] tracking-[0.08em] text-ink-mute uppercase">{weekday(e.date)}</span>
        </time>
      </div>
      <div className={cn(spine(ghost), "min-h-[3.75rem]", last ? "pb-2" : "pb-8")}>
        <span
          aria-hidden
          className={cn(
            "absolute top-[0.6rem] -left-[5px] size-[9px] rounded-full",
            ghost
              ? cn("border border-dashed bg-paper", e.tone === "attention" ? "border-gilt" : "border-ink-mute")
              : e.tone === "attention"
                ? "bg-gilt"
                : e.tone === "ok"
                  ? "bg-ok"
                  : "bg-ink-faint"
          )}
        />
        <div
          className={cn(
            ghost && "rounded-[3px] border border-dashed px-4 py-3",
            ghost && (e.tone === "attention" ? "border-gilt bg-gilt-glow" : "border-rule")
          )}
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className={cn("text-[15px] font-medium", ghost && e.tone !== "attention" ? "text-ink-soft" : "text-ink")}>
              {ghost ? <span className="sr-only">Upcoming: </span> : null}
              {e.title}
            </p>
            {e.link ? (
              <a href={e.link.href} target="_blank" rel="noopener noreferrer" className={cn(textLink, "text-[13px]")}>
                {e.link.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
          </div>
          {e.detail ? (
            <p className={cn("mt-1 text-[13.5px] leading-relaxed text-ink-mute", numerals)}>{e.detail}</p>
          ) : null}
          {e.needsCard ? (
            <div className="mt-3">
              <BillingButton primary label="Update payment method" />
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/* ---------- Details: settings and team, after the record ---------- */

function Details({ overview }: { overview: AccountOverview }) {
  const { user, billing, deployments, organization } = overview;
  const team = new Map<string, string>();
  for (const d of deployments) for (const m of d.members) if (!team.has(m.email)) team.set(m.email, m.role);

  return (
    <section aria-labelledby="details-heading" className="mt-16">
      <h2
        id="details-heading"
        className="font-display border-b border-rule pb-3 text-[1.75rem] leading-tight font-normal text-ink"
      >
        Details
      </h2>
      <dl className="divide-y divide-rule text-[14px]">
        <DetailRow term="Name">
          <form action={updateNameAction} className="flex flex-wrap gap-2">
            <label htmlFor="name" className="sr-only">
              Name
            </label>
            <input
              id="name"
              name="name"
              defaultValue={user.name ?? ""}
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              className={cn(
                "h-9 min-w-0 flex-1 rounded-[3px] border border-rule bg-transparent px-3 text-[14px] text-ink sm:max-w-xs",
                focus
              )}
            />
            <button type="submit" className={btnLine}>
              Save
            </button>
          </form>
        </DetailRow>
        <DetailRow term="Email">{user.email}</DetailRow>
        <DetailRow term="Password">
          <Link href="/reset-password" className={textLink}>
            Change password
          </Link>
        </DetailRow>
        <DetailRow term="Sessions">
          <form action={signOutEverywhereAction} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-ink-soft">Signed in on this device.</span>
            <button type="submit" className={cn(textLink, "cursor-pointer")}>
              Sign out everywhere
            </button>
          </form>
        </DetailRow>
        {billing || organization?.hasBillingAccount ? (
          <DetailRow term="Billing">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className={cn("text-ink-soft", numerals)}>
                {billing?.paymentMethod ? (
                  <p>
                    {brandLabel(billing.paymentMethod.brand)} ending {billing.paymentMethod.last4}, expires{" "}
                    {String(billing.paymentMethod.expMonth).padStart(2, "0")}/{billing.paymentMethod.expYear}
                  </p>
                ) : (
                  <p>No card on file.</p>
                )}
                {billing?.billingEmail ? <p className="text-ink-mute">Receipts go to {billing.billingEmail}</p> : null}
              </div>
              <BillingButton label="Manage billing" />
            </div>
          </DetailRow>
        ) : null}
        {team.size ? (
          <DetailRow term="Team">
            <ul className="grid gap-1.5">
              {[...team].map(([email, role]) => (
                <li key={email} className="flex flex-wrap justify-between gap-x-4">
                  <span className="min-w-0 truncate text-ink">{email}</span>
                  <span className="text-ink-mute">{roleLabel(role)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] text-ink-mute">People are managed in each deployment&rsquo;s console.</p>
          </DetailRow>
        ) : null}
        <DetailRow term="Help">
          <span className="flex flex-wrap gap-x-5 gap-y-2">
            <External href={BOOKING_URL} className={textLink}>
              Book a call
            </External>
            <Link href="/contact" className={textLink}>
              Contact us
            </Link>
          </span>
        </DetailRow>
      </dl>
    </section>
  );
}

function DetailRow({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1.5 py-4 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-center">
      <dt className={label}>{term}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}

/* ---------- Small parts ---------- */

function Dot({ tone }: { tone: Tone }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        tone === "ok" ? "bg-ok" : tone === "attention" ? "bg-gilt" : "bg-ink-faint"
      )}
    />
  );
}

function External({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <span aria-hidden>&#8599;</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function BillingButton({ label: text, primary = false }: { label: string; primary?: boolean }) {
  return (
    <form action={openBillingPortalAction}>
      <FormButton variant="bare" pendingLabel="Opening billing" className={primary ? btnSolid : btnLine}>
        {text}
      </FormButton>
    </form>
  );
}
