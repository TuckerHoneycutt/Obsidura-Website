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
} from "../account/ui";
import { Summary } from "./summary";

export const metadata: Metadata = {
  title: "Your account - Obsidura",
  robots: { index: false, follow: false },
};

const inter = Inter({ subsets: ["latin"], display: "swap" });

// Quiet controls for the reference section: plain text links and hairline buttons, nothing that competes
// with the summary above.
const link =
  "text-ink underline decoration-rule underline-offset-4 motion-safe:transition-colors hover:decoration-ink";
const quietButton =
  "inline-flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-rule px-3 text-[13px] font-medium whitespace-nowrap text-ink motion-safe:transition-colors hover:border-ink-mute disabled:cursor-wait disabled:opacity-60";

function External({ href, children, label }: { href: string; children: ReactNode; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
      {children}
      <span aria-hidden className="ml-0.5 text-ink-mute">
        &#8599;
      </span>
      <span className="sr-only"> {label ? `${label} ` : ""}(opens in a new tab)</span>
    </a>
  );
}

function ActionButton({
  action,
  pendingLabel,
  children,
}: {
  action: () => Promise<void>;
  pendingLabel: string;
  children: ReactNode;
}) {
  return (
    <form action={action}>
      <FormButton variant="bare" pendingLabel={pendingLabel} className={quietButton}>
        {children}
      </FormButton>
    </form>
  );
}

const NOTICES: Record<string, string> = {
  "test-billing": "This is the test account, so billing isn’t connected to Stripe.",
  "test-account": "This is the test account, so its name can’t be changed.",
  "name-saved": "Your name is saved.",
  "name-invalid": "Enter a name of at least two characters.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound(); // these views are dev-only
  const { overview, checkout, notice } = await loadPortal(await searchParams, "/account_3");
  const { user, organization, subscription: sub } = overview;
  const failing = sub?.status === "past_due" || sub?.status === "unpaid";
  const noticeText = notice ? NOTICES[notice] : undefined;

  return (
    <main
      id="content"
      tabIndex={-1}
      className={cn(inter.className, "flex flex-1 justify-center px-5 pt-12 pb-24 sm:px-8 sm:pt-16")}
    >
      <div className="w-full max-w-4xl">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 text-[13px] text-ink-mute">
          <h1 className="font-medium text-ink-soft">
            Your account{organization ? <span className="text-ink-mute"> &middot; {organization.name}</span> : null}
          </h1>
          <div className="flex min-w-0 items-baseline gap-3">
            <span className="min-w-0 truncate">{user.email}</span>
            <form action={logOutAction}>
              <button type="submit" className={cn(link, "cursor-pointer text-ink-soft")}>
                Log out
              </button>
            </form>
          </div>
        </div>

        <section
          aria-label="Summary"
          className={cn(
            "mt-10 sm:mt-14",
            failing && "border-l-2 border-gilt pl-5 sm:-ml-[1.375rem] sm:pl-5"
          )}
        >
          {failing ? (
            <p role="alert" className="mb-4 text-[13px] font-semibold text-gilt">
              Payment failed
            </p>
          ) : null}
          <Summary overview={overview} checkout={checkout} />
          {noticeText ? (
            <p role="status" className="mt-8 text-[14px] text-ink-mute">
              {noticeText}
            </p>
          ) : null}
        </section>

        <div className="mt-16 border-t border-rule sm:mt-24">
          <Reference overview={overview} />
        </div>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Reference: the details, as a plain two-column list.

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="grid scroll-mt-24 gap-x-10 gap-y-3 border-b border-rule py-8 sm:grid-cols-[10rem_minmax(0,1fr)]"
    >
      <h2 id={`${id}-heading`} className="text-[13px] font-medium text-ink-mute sm:pt-[3px]">
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Rows({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-6 gap-y-2.5 text-[14px]">
      {rows.map(([term, detail], i) => (
        <div key={i} className="contents">
          <dt className="text-ink-mute">{term}</dt>
          <dd className={cn("min-w-0 break-words text-ink", numerals)}>{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function Reference({ overview }: { overview: Overview }) {
  const { organization, deployments } = overview;
  return (
    <>
      {organization ? (
        <>
          <DeploymentsGroup deployments={deployments} />
          <PlanGroup overview={overview} />
          <InvoicesGroup invoices={overview.billing?.invoices ?? []} />
          <TeamGroup deployments={deployments} />
        </>
      ) : null}
      <ProfileGroup overview={overview} />
      <Group id="help" title="Help">
        <p className="text-[14px] text-ink-soft">
          Questions about a deployment, your plan or an invoice?{" "}
          <a href="/contact" className={link}>
            Contact us
          </a>{" "}
          or <External href={BOOKING_URL}>book a call</External>.
        </p>
      </Group>
    </>
  );
}

function DeploymentsGroup({ deployments }: { deployments: Deployment[] }) {
  return (
    <Group id="deployments" title="Deployments">
      {deployments.length ? (
        <ul className="grid gap-6">
          {deployments.map((d) => (
            <li key={d.id}>
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[15px] font-medium text-ink">{d.name}</span>
                <span
                  className={cn(
                    "text-[13px]",
                    DEPLOYMENT_STATUS[d.status].tone === "ok" && "text-ok",
                    DEPLOYMENT_STATUS[d.status].tone === "attention" && "text-gilt",
                    DEPLOYMENT_STATUS[d.status].tone === "neutral" && "text-ink-mute"
                  )}
                >
                  {DEPLOYMENT_STATUS[d.status].label}
                </span>
              </p>
              <div className="mt-2.5">
                <Rows
                  rows={[
                    ["Address", displayUrl(d.siteUrl)],
                    ["Started", formatShortDate(d.createdAt)],
                    ["People", `${d.members.length} ${d.members.length === 1 ? "person" : "people"}`],
                    ...(d.status === "active"
                      ? ([
                          [
                            "Open",
                            <span key="open" className="flex flex-wrap gap-x-4 gap-y-1">
                              <External href={d.consoleUrl} label={`${d.name} console`}>
                                Console
                              </External>
                              <External href={d.siteUrl} label={`${d.name} site`}>
                                Site
                              </External>
                            </span>,
                          ],
                        ] as [ReactNode, ReactNode][])
                      : []),
                  ]}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-ink-soft">
          None yet. <External href={BOOKING_URL}>Book an onboarding call</External> to plan the first one.
        </p>
      )}
    </Group>
  );
}

function PlanGroup({ overview }: { overview: Overview }) {
  const { subscription: sub, billing } = overview;
  const price = billing?.price
    ? `${formatMoney(billing.price.amount, billing.price.currency)} a ${billing.price.interval}`
    : "Billed monthly";
  const pm = billing?.paymentMethod;
  const ended = hasEnded(sub);
  const rows: [ReactNode, ReactNode][] = [
    ["Plan", `${PLAN_NAME}${sub ? ` · ${subscriptionStatus(sub).label}` : " · None yet"}`],
    ["Price", price],
  ];
  if (sub?.currentPeriodEnd && !ended) {
    rows.push([sub.cancelAtPeriodEnd ? "Ends" : "Renews", formatShortDate(sub.currentPeriodEnd)]);
  }
  if (sub?.graceUntil && (sub.status === "past_due" || sub.status === "unpaid")) {
    rows.push(["Update card by", <span key="g" className="text-gilt">{formatShortDate(sub.graceUntil)}</span>]);
  }
  if (billing?.upcoming && !ended) {
    rows.push([
      "Next charge",
      `${formatMoney(billing.upcoming.amount, billing.upcoming.currency)} on ${formatShortDate(billing.upcoming.date)}`,
    ]);
  }
  if (pm) {
    rows.push([
      "Card",
      `${brandLabel(pm.brand)} ending ${pm.last4}, expires ${String(pm.expMonth).padStart(2, "0")}/${pm.expYear}`,
    ]);
  }
  if (billing?.billingEmail) rows.push(["Receipts to", billing.billingEmail]);

  return (
    <Group id="plan" title="Plan and billing">
      <Rows rows={rows} />
      <div className="mt-5 flex flex-wrap gap-2">
        {ended ? (
          <ActionButton action={startCheckoutAction} pendingLabel="Opening checkout">
            {sub ? "Subscribe again" : "Subscribe"}
          </ActionButton>
        ) : null}
        {overview.organization?.hasBillingAccount ? (
          <ActionButton action={openBillingPortalAction} pendingLabel="Opening billing">
            Manage billing
          </ActionButton>
        ) : null}
        {!sub ? (
          <a href="/pricing" className={quietButton}>
            See pricing
          </a>
        ) : null}
      </div>
    </Group>
  );
}

const INVOICE_STATUS: Record<Billing["invoices"][number]["status"], { label: string; attention?: boolean }> = {
  paid: { label: "Paid" },
  open: { label: "Due", attention: true },
  uncollectible: { label: "Unpaid", attention: true },
  void: { label: "Void" },
  draft: { label: "Draft" },
};

function InvoicesGroup({ invoices }: { invoices: Billing["invoices"] }) {
  if (!invoices.length) return null;
  return (
    <Group id="invoices" title="Invoices">
      <ul className="grid gap-2.5 text-[14px]">
        {invoices.map((inv) => {
          const status = INVOICE_STATUS[inv.status];
          const href = inv.url ?? inv.pdf;
          return (
            <li
              key={inv.id}
              className={cn(
                "grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-6 sm:grid-cols-[minmax(0,9rem)_5rem_4rem_minmax(0,1fr)]",
                numerals
              )}
            >
              <span className="text-ink-mute">{formatShortDate(inv.date)}</span>
              <span className="text-ink">
                {formatMoney(inv.amount, inv.currency)}
                <span className={cn("ml-3 sm:hidden", status.attention ? "text-gilt" : "text-ink-mute")}>
                  {status.label}
                </span>
              </span>
              <span className={cn("hidden sm:block", status.attention ? "text-gilt" : "text-ink-mute")}>
                {status.label}
              </span>
              <span className="col-start-2 text-ink-mute sm:col-start-auto">
                {href ? (
                  <External href={href} label={`invoice ${inv.number ?? ""}`}>
                    {inv.number ?? "View"}
                  </External>
                ) : (
                  inv.number
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Group>
  );
}

function TeamGroup({ deployments }: { deployments: Deployment[] }) {
  const people = new Map<string, { role: string; on: string[] }>();
  for (const d of deployments) {
    for (const m of d.members) {
      const entry = people.get(m.email) ?? { role: m.role, on: [] };
      if (m.role === "operator") entry.role = "operator";
      entry.on.push(d.name);
      people.set(m.email, entry);
    }
  }
  if (!people.size) return null;
  return (
    <Group id="team" title="Team">
      <ul className="grid gap-2.5 text-[14px]">
        {[...people].map(([email, p]) => (
          <li key={email} className="flex flex-wrap items-baseline gap-x-3">
            <span className="min-w-0 break-words text-ink">{email}</span>
            <span className="text-ink-mute">
              {roleLabel(p.role)} &middot; {p.on.join(", ")}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[13px] text-ink-mute">People are added and removed in each deployment’s console.</p>
    </Group>
  );
}

function ProfileGroup({ overview }: { overview: Overview }) {
  const { user } = overview;
  return (
    <Group id="settings" title="You">
      <form action={updateNameAction} className="flex flex-wrap items-end gap-2">
        <label htmlFor="name" className="w-full text-[13px] text-ink-mute">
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
          className="h-9 w-full max-w-xs min-w-0 rounded-md border border-rule bg-transparent px-3 text-[14px] text-ink placeholder:text-ink-faint focus-visible:border-ink-mute"
        />
        <FormButton variant="bare" pendingLabel="Saving" className={cn(quietButton, "h-9")}>
          Save
        </FormButton>
      </form>
      <div className="mt-6">
        <Rows
          rows={[
            ["Email", user.email],
            [
              "Password",
              <a key="p" href="/reset-password" className={link}>
                Change password
              </a>,
            ],
          ]}
        />
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <form action={logOutAction}>
          <button type="submit" className={quietButton}>
            Log out
          </button>
        </form>
        <ActionButton action={signOutEverywhereAction} pendingLabel="Signing out">
          Sign out everywhere
        </ActionButton>
      </div>
    </Group>
  );
}
