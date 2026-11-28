import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import { signOutEverywhereAction, updateNameAction } from "@/lib/account/actions";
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
  type Overview,
} from "../account/ui";
import {
  BillingButton,
  Block,
  btnPrimary,
  btnSecondary,
  DeploymentLamp,
  EmptyRow,
  External,
  focus,
  isSection,
  label,
  Lamp,
  PaneHead,
  planState,
  Rail,
  Rows,
  SubscribeButton,
  td,
  textLink,
  th,
  type SectionId,
} from "./parts";

export const metadata: Metadata = {
  title: "Your account - Obsidura",
  robots: { index: false, follow: false },
};

const inter = Inter({ subsets: ["latin"], display: "swap" });
const PATH = "/account_0";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  if (process.env.NODE_ENV === "production") notFound(); // these views are dev-only
  const params = await searchParams;
  const { overview, preview, checkout, notice } = await loadPortal(params, PATH);
  const requested = one(params.section);
  const section: SectionId = isSection(requested) ? requested : "overview";

  const href = (s: SectionId) => {
    const q = new URLSearchParams();
    if (s !== "overview") q.set("section", s);
    if (preview) q.set("preview", preview);
    const str = q.toString();
    return str ? `${PATH}?${str}` : PATH;
  };

  const { subscription: sub } = overview;
  const failing = sub?.status === "past_due" || sub?.status === "unpaid";
  const live = !!sub && (sub.status === "active" || sub.status === "trialing");
  const props = { overview, href, notice };

  return (
    <main id="content" tabIndex={-1} className={cn(inter.className, "flex-1 outline-none")}>
      <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8 lg:px-8 lg:pt-8 lg:pb-16">
        <Rail overview={overview} section={section} href={href} />

        <div className="min-w-0 px-5 pt-6 pb-16 sm:px-8 lg:px-0 lg:pt-1">
          {failing || notice === "test-billing" || checkout === "success" ? (
            <div className="mb-6 grid gap-2">
              {failing ? <PaymentFailed graceUntil={sub.graceUntil} /> : null}
              {notice === "test-billing" ? (
                <Banner>This is the test account, so billing isn&rsquo;t connected to Stripe.</Banner>
              ) : null}
              {checkout === "success" ? (
                <Banner>
                  {live
                    ? "Checkout complete. Your plan is active."
                    : "Checkout complete. Your plan will show here in a moment; refresh the page if it doesn't."}
                </Banner>
              ) : null}
            </div>
          ) : null}

          {section === "overview" ? <OverviewPane {...props} /> : null}
          {section === "deployments" ? <DeploymentsPane {...props} /> : null}
          {section === "billing" ? <BillingPane {...props} /> : null}
          {section === "team" ? <TeamPane {...props} /> : null}
          {section === "settings" ? <SettingsPane {...props} /> : null}
        </div>
      </div>
    </main>
  );
}

type PaneProps = { overview: Overview; href: (s: SectionId) => string; notice?: string };

function Banner({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-md border border-rule bg-paper-warm px-3.5 py-2.5 text-[13.5px] text-ink-soft">
      {children}
    </p>
  );
}

function PaymentFailed({ graceUntil }: { graceUntil: Date | null }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-md border border-gilt bg-gilt-glow px-4 py-3.5 sm:flex-row sm:items-center"
    >
      <Lamp tone="attention" className="hidden sm:inline-flex" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-ink">Your last payment didn&rsquo;t go through.</p>
        <p className="mt-0.5 text-[13.5px] text-ink-soft">
          {graceUntil
            ? `Update your card by ${formatDate(graceUntil)} to keep your deployment running.`
            : "Update your card to keep your deployment running."}
        </p>
      </div>
      <BillingButton primary label="Update payment method" />
    </div>
  );
}

const orgName = (o: Overview) => o.organization?.name ?? "Your account";

function priceText(o: Overview): string {
  const p = o.billing?.price;
  return p ? `${formatMoney(p.amount, p.currency)}/${p.interval}` : "Billed monthly";
}

function NoOrganization() {
  return (
    <EmptyRow>
      Your account isn&rsquo;t linked to an organization yet.{" "}
      <Link href="/contact" className={textLink}>
        Contact us
      </Link>{" "}
      and we&rsquo;ll set it up.
    </EmptyRow>
  );
}

/* Overview */

function OverviewPane({ overview, href }: PaneProps) {
  const { organization, subscription: sub, deployments, billing } = overview;
  const plan = planState(overview);
  const ended = hasEnded(sub);
  const people = new Set(deployments.flatMap((d) => d.members.map((m) => m.email))).size;
  const liveCount = deployments.filter((d) => d.status === "active").length;

  return (
    <>
      <PaneHead org={orgName(overview)} title="Overview" />

      {!organization ? (
        <Block id="ov-setup" title="Getting started">
          <NoOrganization />
        </Block>
      ) : ended ? (
        <Block id="ov-plan" title={sub ? "Your plan has ended" : "No plan yet"}>
          <div className="flex flex-col gap-3 px-3.5 py-3.5 sm:flex-row sm:items-center">
            <p className="min-w-0 flex-1 text-[13.5px] text-ink-soft">
              {sub
                ? `${PLAN_NAME} ended${sub.currentPeriodEnd ? ` on ${formatDate(sub.currentPeriodEnd)}` : ""}. Subscribe again to bring your deployment back.`
                : `Subscribe to ${PLAN_NAME}${overview.billing?.price ? ` (${priceText(overview)})` : ""} and we'll set up your deployment.${overview.billing?.price ? "" : " Billed monthly."}`}
            </p>
            <div className="flex flex-wrap gap-2">
              <SubscribeButton />
              <External href={BOOKING_URL} className={btnSecondary}>
                Book a call
              </External>
            </div>
          </div>
          {!sub ? (
            <p className="border-t border-rule px-3.5 py-2.5 text-[12.5px] text-ink-mute">
              See what&rsquo;s included on{" "}
              <Link href="/pricing" className={textLink}>
                Pricing
              </Link>
              .
            </p>
          ) : null}
        </Block>
      ) : null}

      <Block id="ov-status" title="Status">
        <Rows
          rows={[
            [
              "Plan",
              <span key="p" className="flex flex-wrap items-center gap-2">
                <Lamp tone={plan.tone} />
                {organization ? <span>{PLAN_NAME}</span> : null}
                <span className="text-ink-mute">{plan.text}</span>
              </span>,
            ],
            ["Next charge", nextCharge(overview)],
            [
              "Deployments",
              deployments.length ? (
                <Link key="d" href={href("deployments")} scroll={false} className={cn(textLink, numerals)}>
                  {liveCount} live of {deployments.length}
                </Link>
              ) : (
                <span key="d" className="text-ink-mute">None yet</span>
              ),
            ],
            [
              "Team",
              people ? (
                <Link key="t" href={href("team")} scroll={false} className={cn(textLink, numerals)}>
                  {people} {people === 1 ? "person" : "people"}
                </Link>
              ) : (
                <span key="t" className="text-ink-mute">No one yet</span>
              ),
            ],
          ]}
        />
      </Block>

      {deployments.length ? (
        <Block
          id="ov-deps"
          title="Deployments"
          actions={
            <Link href={href("deployments")} scroll={false} className={cn(textLink, "text-[12.5px]")}>
              All deployments
            </Link>
          }
        >
          <DeploymentTable overview={overview} compact />
        </Block>
      ) : null}

      {billing?.invoices.length ? (
        <Block
          id="ov-inv"
          title="Recent invoices"
          actions={
            <Link href={href("billing")} scroll={false} className={cn(textLink, "text-[12.5px]")}>
              Billing
            </Link>
          }
        >
          <InvoiceTable invoices={billing.invoices.slice(0, 3)} />
        </Block>
      ) : null}

      <Block id="ov-help" title="Help">
        <div className="flex flex-col gap-3 px-3.5 py-3 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 text-[13.5px] text-ink-soft">Questions about your deployment or bill? Talk to us.</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/contact" className={btnSecondary}>
              Contact us
            </Link>
            <External href={BOOKING_URL} className={btnSecondary}>
              Book a call
            </External>
          </div>
        </div>
      </Block>
    </>
  );
}

function nextCharge(o: Overview) {
  const { subscription: sub, billing } = o;
  if (!sub || hasEnded(sub)) return <span className="text-ink-mute">None</span>;
  if (sub.cancelAtPeriodEnd)
    return (
      <span className="text-ink-mute">
        None. Your plan ends {sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : "at the end of this period"}.
      </span>
    );
  if (billing?.upcoming)
    return (
      <span className={numerals}>
        {formatMoney(billing.upcoming.amount, billing.upcoming.currency)} on {formatDate(billing.upcoming.date)}
      </span>
    );
  return sub.currentPeriodEnd ? (
    <span>Renews {formatDate(sub.currentPeriodEnd)}</span>
  ) : (
    <span className="text-ink-mute">Billed monthly</span>
  );
}

/* Deployments */

function DeploymentTable({ overview, compact = false }: { overview: Overview; compact?: boolean }) {
  const { deployments } = overview;
  // Rows rather than a table, so a narrow screen stacks each deployment instead of scrolling sideways.
  const cols = compact
    ? "md:grid-cols-[minmax(0,1fr)_8rem_17rem]"
    : "md:grid-cols-[minmax(0,1fr)_8rem_9.5rem_6.5rem_17rem]";
  return (
    <div>
      <div aria-hidden className={cn("hidden border-b border-rule bg-paper-warm/60 md:grid", cols)}>
        <span className={th}>Deployment</span>
        <span className={th}>Status</span>
        {!compact ? (
          <>
            <span className={th}>Host</span>
            <span className={th}>Created</span>
          </>
        ) : null}
        <span className={th} />
      </div>
      <ul className="divide-y divide-rule text-[13.5px]">
        {deployments.map((d) => (
          <li key={d.id} className={cn("grid gap-x-0 gap-y-1 py-1 md:items-center md:py-0", cols)}>
            <div className={cn(td, "min-w-0 pb-0 md:pb-2.5")}>
              <p className="font-medium text-ink">{d.name}</p>
              <p className="truncate text-[12px] text-ink-mute">{displayUrl(d.siteUrl)}</p>
            </div>
            <div className={cn(td, "py-0 whitespace-nowrap md:py-2.5")}>
              <span className="sr-only">Status: </span>
              <span className="inline-flex items-center gap-2 text-ink-soft">
                <DeploymentLamp d={d} />
                {DEPLOYMENT_STATUS[d.status].label}
              </span>
            </div>
            {!compact ? (
              <>
                <div className={cn(td, "py-0 text-ink-soft md:py-2.5")}>
                  <span className="text-ink-mute md:sr-only">Host </span>
                  {d.hostName ?? "Not assigned"}
                  <span className="text-ink-mute"> · {d.provider}</span>
                </div>
                <div className={cn(td, "py-0 whitespace-nowrap text-ink-soft md:py-2.5", numerals)}>
                  <span className="text-ink-mute md:sr-only">Created </span>
                  {formatShortDate(d.createdAt)}
                </div>
              </>
            ) : null}
            <div className={cn(td, "pt-1.5 md:pt-2.5 md:text-right")}>
              {d.status === "active" ? (
                <div className="flex flex-wrap gap-1.5 md:justify-end">
                  <External href={d.consoleUrl} className={btnPrimary}>
                    Open console
                  </External>
                  <External href={d.siteUrl} className={btnSecondary}>
                    Visit site
                  </External>
                </div>
              ) : (
                <span className="text-[12px] text-ink-mute">{deploymentHint(d.status)}</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function deploymentHint(status: Overview["deployments"][number]["status"]): string {
  switch (status) {
    case "provisioning":
      return "Console opens when it's ready";
    case "planned":
      return "Not started yet";
    case "suspended":
      return "Back once your plan is active";
    case "failed":
      return "Contact us for help";
    default:
      return "";
  }
}

function DeploymentsPane({ overview }: PaneProps) {
  const { organization, subscription: sub, deployments } = overview;
  return (
    <>
      <PaneHead
        org={orgName(overview)}
        title="Deployments"
        description="Where your apps run. Manage apps, people and data in each deployment's console."
      />
      <Block id="dep-list" title="All deployments" meta={deployments.length ? <span className={numerals}>{deployments.length}</span> : null}>
        {deployments.length ? (
          <DeploymentTable overview={overview} />
        ) : !organization ? (
          <NoOrganization />
        ) : hasEnded(sub) ? (
          <div className="flex flex-col gap-3 px-3.5 py-3.5 sm:flex-row sm:items-center">
            <p className="min-w-0 flex-1 text-[13.5px] text-ink-mute">
              No deployments yet. Subscribe and we&rsquo;ll set one up for you.
            </p>
            <SubscribeButton />
          </div>
        ) : (
          <EmptyRow>No deployments yet. Yours will show here once we start setting it up.</EmptyRow>
        )}
      </Block>
    </>
  );
}

/* Billing */

function InvoiceTable({ invoices }: { invoices: NonNullable<Overview["billing"]>["invoices"] }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-[13.5px]">
        <thead className="border-b border-rule bg-paper-warm/60">
          <tr>
            <th scope="col" className={th}>
              Invoice
            </th>
            <th scope="col" className={cn(th, "hidden sm:table-cell")}>
              Date
            </th>
            <th scope="col" className={cn(th, "text-right")}>
              Amount
            </th>
            <th scope="col" className={th}>
              Status
            </th>
            <th scope="col" className={cn(th, "text-right")}>
              <span className="sr-only">Links</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {invoices.map((inv) => {
            const open = inv.status === "open" || inv.status === "uncollectible";
            return (
              <tr key={inv.id}>
                <td className={cn(td, "text-ink", numerals)}>
                  {inv.number ?? "Invoice"}
                  <span className="block text-[12px] text-ink-mute sm:hidden">{formatShortDate(inv.date)}</span>
                </td>
                <td className={cn(td, "hidden whitespace-nowrap text-ink-soft sm:table-cell", numerals)}>{formatShortDate(inv.date)}</td>
                <td className={cn(td, "text-right text-ink", numerals)}>{formatMoney(inv.amount, inv.currency)}</td>
                <td className={td}>
                  <span className="inline-flex items-center gap-2 text-ink-soft">
                    <Lamp tone={inv.status === "paid" ? "ok" : open ? "attention" : "neutral"} />
                    {INVOICE_STATUS[inv.status]}
                  </span>
                </td>
                <td className={cn(td, "text-right whitespace-nowrap")}>
                  {inv.url ? (
                    <External href={inv.url} className={cn(textLink, "text-[12.5px]")}>
                      View
                    </External>
                  ) : null}
                  {inv.pdf ? (
                    <External href={inv.pdf} className={cn(textLink, "ml-3 text-[12.5px]")}>
                      PDF
                    </External>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const INVOICE_STATUS: Record<NonNullable<Overview["billing"]>["invoices"][number]["status"], string> = {
  paid: "Paid",
  open: "Unpaid",
  void: "Void",
  uncollectible: "Unpaid",
  draft: "Draft",
};

function BillingPane({ overview }: PaneProps) {
  const { organization, subscription: sub, billing } = overview;
  const head = (
    <PaneHead
      org={orgName(overview)}
      title="Billing"
      description="Your plan, card and invoices. Changes happen on Stripe's secure page."
      actions={organization?.hasBillingAccount ? <BillingButton /> : null}
    />
  );
  if (!organization)
    return (
      <>
        {head}
        <Block id="bill-plan" title="Plan">
          <NoOrganization />
        </Block>
      </>
    );

  const ended = hasEnded(sub);
  const pm = billing?.paymentMethod;
  const status = sub ? (ended ? { label: "Ended", tone: "neutral" as const } : subscriptionStatus(sub)) : null;

  return (
    <>
      {head}
      <Block id="bill-plan" title="Plan" actions={ended ? <SubscribeButton /> : null}>
        <Rows
          rows={[
            ["Plan", PLAN_NAME],
            [
              "Status",
              status ? (
                <span key="s" className="inline-flex items-center gap-2">
                  <Lamp tone={status.tone} />
                  {status.label}
                </span>
              ) : (
                <span key="s" className="text-ink-mute">Not subscribed</span>
              ),
            ],
            ["Price", <span key="pr" className={numerals}>{priceText(overview)}</span>],
            [
              sub?.cancelAtPeriodEnd || ended ? "Ends" : "Renews",
              sub?.currentPeriodEnd ? (
                <span key="r" className={numerals}>{formatDate(sub.currentPeriodEnd)}</span>
              ) : (
                <span key="r" className="text-ink-mute">—</span>
              ),
            ],
            ["Next charge", nextCharge(overview)],
          ]}
        />
      </Block>

      <Block
        id="bill-pay"
        title="Payment"
        actions={organization.hasBillingAccount ? <BillingButton label={pm ? "Update card" : "Add a card"} /> : null}
      >
        <Rows
          rows={[
            [
              "Card",
              pm ? (
                <span key="c" className={numerals}>
                  {brandLabel(pm.brand)} ending {pm.last4}
                  <span className="text-ink-mute">
                    {" "}
                    · expires {String(pm.expMonth).padStart(2, "0")}/{pm.expYear}
                  </span>
                </span>
              ) : (
                <span key="c" className="text-ink-mute">
                  {billing === null && organization.hasBillingAccount ? "Couldn't load right now" : "None on file"}
                </span>
              ),
            ],
            [
              "Billing email",
              billing?.billingEmail ? (
                <span key="e" className="break-all">{billing.billingEmail}</span>
              ) : (
                <span key="e" className="text-ink-mute">Not set</span>
              ),
            ],
          ]}
        />
      </Block>

      <Block id="bill-inv" title="Invoices" meta={billing?.invoices.length ? <span className={numerals}>{billing.invoices.length}</span> : null}>
        {billing?.invoices.length ? (
          <InvoiceTable invoices={billing.invoices} />
        ) : (
          <EmptyRow>
            {billing === null && organization.hasBillingAccount ? "Invoices couldn’t be loaded right now." : "No invoices yet."}
          </EmptyRow>
        )}
      </Block>

      {!ended && !sub?.cancelAtPeriodEnd && organization.hasBillingAccount ? (
        <p className="mt-4 text-[12.5px] text-ink-mute">To cancel, use Manage billing. Your plan runs to the end of the period you&rsquo;ve paid for.</p>
      ) : null}
    </>
  );
}

/* Team */

function TeamPane({ overview }: PaneProps) {
  const { deployments } = overview;
  const people = new Map<string, { roles: Set<string>; deployments: string[] }>();
  for (const d of deployments)
    for (const m of d.members) {
      const p = people.get(m.email) ?? { roles: new Set(), deployments: [] };
      p.roles.add(m.role);
      p.deployments.push(d.name);
      people.set(m.email, p);
    }

  return (
    <>
      <PaneHead
        org={orgName(overview)}
        title="Team"
        description="Who can sign in to your deployments. Add or remove people in a deployment's console."
      />
      <Block id="team-list" title="People" meta={people.size ? <span className={numerals}>{people.size}</span> : null}>
        {people.size ? (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-[13.5px]">
              <thead className="border-b border-rule bg-paper-warm/60">
                <tr>
                  <th scope="col" className={th}>
                    Person
                  </th>
                  <th scope="col" className={th}>
                    Role
                  </th>
                  <th scope="col" className={th}>
                    Deployments
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {[...people].map(([email, p]) => (
                  <tr key={email}>
                    <td className={cn(td, "break-all text-ink")}>
                      {email}
                      {email === overview.user.email ? <span className="ml-2 text-[12px] text-ink-mute">You</span> : null}
                    </td>
                    <td className={cn(td, "text-ink-soft")}>{[...p.roles].map(roleLabel).join(", ")}</td>
                    <td className={cn(td, "text-ink-soft")}>{p.deployments.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyRow>
            {deployments.length
              ? "No one has access yet."
              : "No one yet. People appear here once you have a deployment."}
          </EmptyRow>
        )}
      </Block>
    </>
  );
}

/* Settings */

const NOTICES: Record<string, string> = {
  "name-saved": "Saved.",
  "name-invalid": "Enter a name of at least two characters.",
  "test-account": "This is the test account, so changes aren't saved.",
};

function SettingsPane({ overview, notice }: PaneProps) {
  const { user } = overview;
  const message = notice ? NOTICES[notice] : undefined;
  const input = cn(
    "h-8 min-w-0 rounded-md border border-rule bg-paper px-2.5 text-[13.5px] text-ink placeholder:text-ink-faint light:bg-white",
    focus
  );
  return (
    <>
      <PaneHead org={orgName(overview)} title="Settings" description="Your profile and how you sign in." />
      {message ? (
        <div className="mt-5">
          <Banner>{message}</Banner>
        </div>
      ) : null}

      <Block id="set-profile" title="Profile">
        <form action={updateNameAction}>
          <Rows
            rows={[
              [
                "Name",
                <span key="n" className="flex flex-wrap gap-2">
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
                    className={cn(input, "max-w-xs flex-1 basis-48")}
                  />
                  <button type="submit" className={btnPrimary}>
                    Save
                  </button>
                </span>,
              ],
              [
                "Email",
                <span key="e">
                  <span className="break-all">{user.email}</span>
                  <span className="mt-0.5 block text-[12.5px] text-ink-mute">
                    Also how you sign in to your deployment. To change it,{" "}
                    <Link href="/contact" className={textLink}>
                      contact us
                    </Link>
                    .
                  </span>
                </span>,
              ],
            ]}
          />
        </form>
      </Block>

      <Block id="set-security" title="Sign-in and security">
        <ul className="divide-y divide-rule">
          <SettingRow
            title="Password"
            body="The same password signs you in here and on your deployment."
            action={
              <Link href="/reset-password" className={btnSecondary}>
                Change password
              </Link>
            }
          />
          <SettingRow
            title="Sessions"
            body="Signed in somewhere you shouldn't be? End every session for this portal."
            action={
              <form action={signOutEverywhereAction}>
                <button type="submit" className={btnSecondary}>
                  Sign out everywhere
                </button>
              </form>
            }
          />
        </ul>
      </Block>

      <Block id="set-close" title="Close account">
        <EmptyRow>
          We&rsquo;ll export your data for you first, then remove the deployment and everything on it.{" "}
          <Link href="/contact" className={textLink}>
            Contact us
          </Link>{" "}
          to start.
        </EmptyRow>
      </Block>

      <p className={cn(label, "mt-6 normal-case tracking-normal")}>
        Signed in as <span className="text-ink-soft">{user.email}</span>
      </p>
    </>
  );
}

function SettingRow({ title, body, action }: { title: string; body: string; action: ReactNode }) {
  return (
    <li className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium text-ink">{title}</p>
        <p className="text-[12.5px] text-ink-mute">{body}</p>
      </div>
      {action}
    </li>
  );
}
