import Link from "next/link";
import { updateNameAction, signOutEverywhereAction } from "@/lib/account/actions";
import { BOOKING_URL } from "@/lib/booking";
import { cn } from "@/lib/utils";
import {
  brandLabel,
  caps,
  Card,
  DEPLOYMENT_STATUS,
  DeploymentLinks,
  displayUrl,
  Empty,
  Facts,
  formatDate,
  formatMoney,
  formatShortDate,
  hasEnded,
  linkClass,
  ManageBilling,
  Note,
  numerals,
  pillDark,
  pillSmall,
  pillSoft,
  PLAN_NAME,
  roleLabel,
  Section,
  Status,
  Subscribe,
  subscriptionStatus,
  Tile,
  type Billing,
  type Deployment,
  type Overview,
  type Subscription,
  type Tone,
} from "./ui";

export const TABS = [
  { id: "overview", label: "Overview" },
  { id: "deployments", label: "Deployments" },
  { id: "billing", label: "Billing" },
  { id: "team", label: "Team" },
  { id: "settings", label: "Settings" },
] as const;
export type TabId = (typeof TABS)[number]["id"];

export function isTab(value: string | undefined): value is TabId {
  return TABS.some((t) => t.id === value);
}

type TabProps = { overview: Overview; href: (tab: TabId) => string; notice?: string };

/* ----------------------------------------------------------------------------------------------- Overview */

export function OverviewTab({ overview, href }: TabProps) {
  const { organization, subscription: sub, deployments, billing } = overview;
  const live = deployments.filter((d) => d.status === "active");
  const firstLive = live[0];

  return (
    <>
      <Section id="glance" title="At a glance" description="your plan, your next charge and your deployments">
        <div className="grid gap-4 md:grid-cols-3">
          <Tile
            label="Plan"
            footer={
              !organization ? null : hasEnded(sub) ? (
                <Subscribe />
              ) : (
                <Link href={href("billing")} className={cn(pillSoft, pillSmall)}>
                  View billing
                </Link>
              )
            }
          >
            <PlanSummary subscription={sub} billing={billing} />
          </Tile>

          <Tile
            label="Next charge"
            footer={
              billing?.paymentMethod ? (
                <p className="text-[13px] text-ink-mute">
                  {brandLabel(billing.paymentMethod.brand)} ending {billing.paymentMethod.last4}
                </p>
              ) : null
            }
          >
            {billing?.upcoming && !hasEnded(sub) && !sub?.cancelAtPeriodEnd ? (
              <>
                <p className={cn("font-display text-[2rem] leading-none text-ink", numerals)}>
                  {formatMoney(billing.upcoming.amount, billing.upcoming.currency)}
                </p>
                <p className="mt-2 text-[14px] text-ink-soft">on {formatDate(billing.upcoming.date)}</p>
              </>
            ) : (
              <p className="font-display text-[1.25rem] leading-snug text-ink-mute italic">No upcoming charge</p>
            )}
          </Tile>

          <Tile
            label="Deployments"
            footer={
              firstLive ? (
                <a href={firstLive.consoleUrl} target="_blank" rel="noopener noreferrer" className={cn(pillDark, pillSmall)}>
                  Open console<span aria-hidden>&#8599;</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <a href={BOOKING_URL} className={cn(pillSoft, pillSmall)}>
                  Book an onboarding call
                </a>
              )
            }
          >
            <p className={cn("font-display text-[2rem] leading-none text-ink", numerals)}>
              {live.length}
              <span className="text-[1.25rem] text-ink-mute"> / {deployments.length}</span>
            </p>
            <p className="mt-2 text-[14px] text-ink-soft">{deployments.length ? "live" : "Nothing set up yet"}</p>
          </Tile>
        </div>
      </Section>

      <Section
        id="deployments"
        title="Deployments"
        description="where your apps run"
        actions={
          deployments.length ? (
            <Link href={href("deployments")} className={cn(pillSoft, pillSmall)}>
              Details
            </Link>
          ) : null
        }
      >
        <DeploymentList deployments={deployments} />
      </Section>

      <HelpSection />
    </>
  );
}

function PlanSummary({ subscription: sub, billing }: { subscription: Subscription | null; billing: Billing | null }) {
  if (hasEnded(sub)) {
    return (
      <>
        <p className="font-display text-[1.5rem] leading-snug text-ink">{sub ? "Plan ended" : "No plan yet"}</p>
        <p className="mt-1 text-[14px] text-ink-soft">{PLAN_NAME}, billed monthly.</p>
      </>
    );
  }
  const status = subscriptionStatus(sub!);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-display text-[1.5rem] leading-snug text-ink">{PLAN_NAME}</p>
        <Status tone={status.tone}>{status.label}</Status>
      </div>
      <p className={cn("mt-1 text-[14px] text-ink-soft", numerals)}>
        {billing?.price ? `${formatMoney(billing.price.amount, billing.price.currency)} / ${billing.price.interval}` : "Billed monthly"}
        {sub!.currentPeriodEnd ? ` · ${sub!.cancelAtPeriodEnd ? "ends" : "renews"} ${formatShortDate(sub!.currentPeriodEnd)}` : ""}
      </p>
    </>
  );
}

function DeploymentList({ deployments }: { deployments: Deployment[] }) {
  if (!deployments.length) {
    return (
      <Empty action={<a href={BOOKING_URL} className={pillDark}>Book an onboarding call</a>}>
        Nothing yet &mdash; your deployment arrives here once it&rsquo;s set up.
      </Empty>
    );
  }
  return (
    <Card>
      <ul className="divide-y divide-rule">
        {deployments.map((d) => {
          const status = DEPLOYMENT_STATUS[d.status];
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-display text-[1.25rem] leading-snug text-ink">{d.name}</p>
                <p className="mt-0.5 truncate text-[13px] text-ink-mute">{displayUrl(d.siteUrl)}</p>
              </div>
              <Status tone={status.tone}>{status.label}</Status>
              <div className="flex gap-2">
                <DeploymentLinks deployment={d} small />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function HelpSection() {
  return (
    <Section id="help" title="Help" description="questions about your deployment, plan or an invoice">
      <div className="flex flex-wrap gap-2">
        <a href={BOOKING_URL} className={pillDark}>
          Book a call
        </a>
        <Link href="/contact" className={pillSoft}>
          Contact us
        </Link>
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------------------------------------- Deployments */

const PROVIDERS: Record<string, string> = { netcup: "Netcup, Germany" };

export function DeploymentsTab({ overview }: TabProps) {
  const { deployments } = overview;
  return (
    <>
      <Section id="deployments" title="Deployments" description="each runs on its own host, managed by us">
        {deployments.length ? (
          <div className="grid gap-5">
            {deployments.map((d) => (
              <DeploymentCard key={d.id} deployment={d} />
            ))}
          </div>
        ) : (
          <DeploymentList deployments={deployments} />
        )}
      </Section>

      <Section id="more" title="Another deployment?" description="a staging copy, a second team or a new company">
        <p className="max-w-[60ch] text-[14px] leading-relaxed text-ink-soft">
          Each deployment is its own Pantheon, on its own host. Tell us what you need and we&rsquo;ll set it up.
        </p>
        <div className="mt-4">
          <a href={BOOKING_URL} className={pillDark}>
            Book a call
          </a>
        </div>
      </Section>
    </>
  );
}

const DEPLOYMENT_NOTE: Partial<Record<Deployment["status"], string>> = {
  provisioning: "We're setting this deployment up. It opens here as soon as it's ready.",
  planned: "This deployment is scheduled. We'll email you when it's ready.",
  suspended: "Suspended for an unpaid balance. Pay it in Billing and it starts again.",
  failed: "Something went wrong on this deployment. We've been alerted and are on it.",
  deprovisioned: "This deployment has been removed.",
};

function DeploymentCard({ deployment: d }: { deployment: Deployment }) {
  const status = DEPLOYMENT_STATUS[d.status];
  const note = DEPLOYMENT_NOTE[d.status];
  return (
    <Card className="py-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-rule py-5">
        <div className="min-w-0 flex-1 basis-56">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-[1.5rem] leading-snug text-ink">{d.name}</h3>
            <Status tone={status.tone}>{status.label}</Status>
          </div>
          {note ? <p className="mt-1 text-[14px] text-ink-soft">{note}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <DeploymentLinks deployment={d} />
        </div>
      </div>
      <Facts
        rows={[
          ["Address", <span key="a" className="break-words">{displayUrl(d.siteUrl)}</span>],
          ["Console", <span key="c" className="break-words">{displayUrl(d.consoleUrl)}</span>],
          ["Hosting", PROVIDERS[d.provider] ?? d.provider],
          ...(d.hostName ? ([["Host", <span key="h">{d.hostName}</span>]] as [string, React.ReactNode][]) : []),
          ["Running since", formatDate(d.createdAt)],
          ["People", `${d.members.length} ${d.members.length === 1 ? "person" : "people"}`],
        ]}
      />
    </Card>
  );
}

/* ------------------------------------------------------------------------------------------------ Billing */

const INVOICE_STATUS: Record<Billing["invoices"][number]["status"], { label: string; tone: Tone }> = {
  paid: { label: "Paid", tone: "ok" },
  open: { label: "Due", tone: "attention" },
  uncollectible: { label: "Unpaid", tone: "attention" },
  void: { label: "Void", tone: "neutral" },
  draft: { label: "Draft", tone: "neutral" },
};

export function BillingTab({ overview }: TabProps) {
  const { organization, subscription: sub, billing } = overview;

  if (!organization) {
    return (
      <Section id="plan" title="Plan" description="what you pay and when">
        <Empty>
          Your account isn&rsquo;t linked to an organization yet &mdash;{" "}
          <Link href="/contact" className={linkClass}>
            contact us
          </Link>{" "}
          and we&rsquo;ll set it up.
        </Empty>
      </Section>
    );
  }

  const ended = hasEnded(sub);
  const canCancel = !ended && !sub!.cancelAtPeriodEnd && organization.hasBillingAccount;
  const pm = billing?.paymentMethod;

  return (
    <>
      <Section
        id="plan"
        title="Plan"
        description="what you pay and when"
        actions={organization.hasBillingAccount ? <ManageBilling className={pillSmall} /> : null}
      >
        <div className="grid gap-4 md:grid-cols-3">
          <Tile label="Plan" footer={ended ? <Subscribe /> : null}>
            <PlanSummary subscription={sub} billing={billing} />
          </Tile>

          <Tile
            label="Payment method"
            footer={organization.hasBillingAccount ? <ManageBilling label={pm ? "Update card" : "Add a card"} className={pillSmall} /> : null}
          >
            {pm ? (
              <>
                <p className={cn("text-[16px] font-medium text-ink", numerals)}>
                  {brandLabel(pm.brand)} &bull;&bull;&bull;&bull; {pm.last4}
                </p>
                <p className={cn("mt-1 text-[14px] text-ink-soft", numerals)}>
                  Expires {String(pm.expMonth).padStart(2, "0")}/{pm.expYear}
                </p>
              </>
            ) : (
              <p className="font-display text-[1.25rem] leading-snug text-ink-mute italic">
                {billing ? "No card on file" : "Shown once you subscribe"}
              </p>
            )}
          </Tile>

          <Tile label="Next charge">
            {billing?.upcoming && !ended && !sub!.cancelAtPeriodEnd ? (
              <>
                <p className={cn("font-display text-[2rem] leading-none text-ink", numerals)}>
                  {formatMoney(billing.upcoming.amount, billing.upcoming.currency)}
                </p>
                <p className="mt-2 text-[14px] text-ink-soft">on {formatDate(billing.upcoming.date)}</p>
              </>
            ) : (
              <p className="font-display text-[1.25rem] leading-snug text-ink-mute italic">
                {sub?.cancelAtPeriodEnd && sub.currentPeriodEnd
                  ? `None. Your plan ends ${formatDate(sub.currentPeriodEnd)}.`
                  : "No upcoming charge"}
              </p>
            )}
          </Tile>
        </div>
      </Section>

      <Section id="invoices" title="Invoices" description="receipts for every charge">
        {billing?.invoices.length ? (
          <Card>
            <table className={cn("w-full text-left text-[14px]", numerals)}>
              <thead>
                <tr className={cn(caps, "border-b border-rule text-ink-mute")}>
                  <th scope="col" className="py-3 pr-4 font-semibold">Date</th>
                  <th scope="col" className="hidden py-3 pr-4 font-semibold sm:table-cell">Invoice</th>
                  <th scope="col" className="py-3 pr-4 text-right font-semibold">Amount</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Status</th>
                  <th scope="col" className="py-3 text-right font-semibold"><span className="sr-only">Receipt</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {billing.invoices.map((inv) => {
                  const status = INVOICE_STATUS[inv.status];
                  const link = inv.pdf ?? inv.url;
                  return (
                    <tr key={inv.id}>
                      <td className="py-3.5 pr-4 whitespace-nowrap text-ink">{formatShortDate(inv.date)}</td>
                      <td className="hidden py-3.5 pr-4 text-ink-mute sm:table-cell">{inv.number ?? "—"}</td>
                      <td className="py-3.5 pr-4 text-right text-ink">{formatMoney(inv.amount, inv.currency)}</td>
                      <td className="py-3.5 pr-4"><Status tone={status.tone}>{status.label}</Status></td>
                      <td className="py-3.5 text-right">
                        {link ? (
                          <a href={link} target="_blank" rel="noopener noreferrer" className={linkClass}>
                            {inv.pdf ? "PDF" : "View"}
                            <span className="sr-only"> invoice {inv.number} (opens in a new tab)</span>
                          </a>
                        ) : (
                          <span className="text-ink-faint">&mdash;</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        ) : (
          <Empty>{billing === null && organization.hasBillingAccount ? "Invoices couldn’t be loaded right now." : "No invoices yet."}</Empty>
        )}
      </Section>

      <Section id="contact" title="Billing details" description="who gets receipts, and what's on them">
        <Card>
          <Facts
            rows={[
              ["Receipts go to", billing?.billingEmail ?? overview.user.email],
              ["Address & tax ID", <span key="t" className="text-ink-soft">Edit under Manage billing</span>],
            ]}
          />
        </Card>
      </Section>

      {canCancel ? (
        <Section id="cancel" title="Cancel plan" description="no fees, no notice period">
          <p className="max-w-[62ch] text-[14px] leading-relaxed text-ink-soft">
            Your deployment keeps running until the end of the period you&rsquo;ve paid for
            {sub!.currentPeriodEnd ? `, ${formatDate(sub!.currentPeriodEnd)}` : ""}. You can change your mind until then.
          </p>
          <div className="mt-4">
            <ManageBilling label="Cancel plan" />
          </div>
        </Section>
      ) : null}
    </>
  );
}

/* --------------------------------------------------------------------------------------------------- Team */

export function TeamTab({ overview }: TabProps) {
  const { deployments } = overview;
  const people = new Map<string, { email: string; role: string; deployments: string[] }>();
  for (const d of deployments) {
    for (const m of d.members) {
      const person = people.get(m.email) ?? { email: m.email, role: m.role, deployments: [] };
      if (m.role === "operator") person.role = "operator";
      person.deployments.push(d.name);
      people.set(m.email, person);
    }
  }
  const list = [...people.values()].sort((a, b) => Number(b.role === "operator") - Number(a.role === "operator"));
  const console = deployments.find((d) => d.status === "active");

  return (
    <Section
      id="people"
      title="People"
      description="who can sign in to your deployments"
      actions={
        console ? (
          <a href={console.consoleUrl} target="_blank" rel="noopener noreferrer" className={cn(pillDark, pillSmall)}>
            Manage in console<span aria-hidden>&#8599;</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null
      }
    >
      {list.length ? (
        <>
          <Card>
            <ul className="divide-y divide-rule">
              {list.map((p) => (
                <li key={p.email} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-paper-warm text-[13px] font-semibold text-ink-soft uppercase"
                  >
                    {p.email.charAt(0)}
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-[14px] font-medium text-ink">{p.email}</p>
                    <p className="mt-0.5 truncate text-[13px] text-ink-mute">{p.deployments.join(", ")}</p>
                  </div>
                  <Status tone={p.role === "operator" ? "ok" : "neutral"}>{roleLabel(p.role)}</Status>
                </li>
              ))}
            </ul>
          </Card>
          <p className="mt-4 max-w-[62ch] text-[13px] leading-relaxed text-ink-mute">
            People are added and removed in your deployment&rsquo;s console, where you also choose what each of them
            can see and do.
          </p>
        </>
      ) : (
        <Empty>No one yet &mdash; people appear here once your deployment is set up.</Empty>
      )}
    </Section>
  );
}

/* ----------------------------------------------------------------------------------------------- Settings */

const SETTINGS_NOTICES: Record<string, string> = {
  "name-saved": "Saved.",
  "name-invalid": "Enter a name of at least two characters.",
  "test-account": "This is the test account, so changes aren’t saved.",
};

const inputClass =
  "h-10 w-full rounded-md border border-rule bg-paper px-3 text-[14px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink light:bg-white";

export function SettingsTab({ overview, notice }: TabProps) {
  const { user } = overview;
  const message = notice ? SETTINGS_NOTICES[notice] : undefined;
  return (
    <>
      <Section id="profile" title="Profile" description="how we address you">
        {message ? (
          <div className="mb-4">
            <Note>{message}</Note>
          </div>
        ) : null}
        <Card className="py-5">
          <form action={updateNameAction} className="grid gap-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
            <label htmlFor="name" className="text-[14px] text-ink-mute">
              Name
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="name"
                name="name"
                defaultValue={user.name ?? ""}
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                className={cn(inputClass, "max-w-sm flex-1 basis-56")}
              />
              <button type="submit" className={cn(pillDark, "cursor-pointer")}>
                Save
              </button>
            </div>
            <p className="text-[14px] text-ink-mute">Email</p>
            <p className="min-w-0 text-[14px] text-ink">
              <span className="break-all">{user.email}</span>
              <span className="mt-1 block text-[13px] text-ink-mute">
                To change it,{" "}
                <Link href="/contact" className={linkClass}>
                  contact us
                </Link>
                . It&rsquo;s also how you sign in to your deployment.
              </span>
            </p>
          </form>
        </Card>
      </Section>

      <Section id="security" title="Sign-in & security" description="your password and where you're signed in">
        <Card>
          <ul className="divide-y divide-rule">
            <SettingRow
              title="Password"
              body="The same password signs you in here and on your deployment."
              action={
                <Link href="/reset-password" className={cn(pillSoft, pillSmall)}>
                  Change password
                </Link>
              }
            />
            <SettingRow
              title="Sessions"
              body="Lost a laptop, or signed in somewhere public? Sign out of this portal everywhere."
              action={
                <form action={signOutEverywhereAction}>
                  <button type="submit" className={cn(pillSoft, pillSmall, "cursor-pointer")}>
                    Sign out everywhere
                  </button>
                </form>
              }
            />
          </ul>
        </Card>
      </Section>

      <Section id="close" title="Close account" description="and remove your deployment">
        <p className="max-w-[62ch] text-[14px] leading-relaxed text-ink-soft">
          We&rsquo;ll export your data for you first, then remove the deployment and everything on it.{" "}
          <Link href="/contact" className={linkClass}>
            Contact us
          </Link>{" "}
          to start.
        </p>
      </Section>
    </>
  );
}

function SettingRow({ title, body, action }: { title: string; body: string; action: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="text-[14px] font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-[13px] text-ink-mute">{body}</p>
      </div>
      {action}
    </li>
  );
}
