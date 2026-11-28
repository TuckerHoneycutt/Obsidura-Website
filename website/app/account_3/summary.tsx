import type { ReactNode } from "react";
import { FormButton } from "@/components/account/form-button";
import { openBillingPortalAction, startCheckoutAction } from "@/lib/billing/actions";
import { BOOKING_URL } from "@/lib/booking";
import { cn } from "@/lib/utils";
import { brandLabel, formatMoney, numerals, PLAN_NAME, type Deployment, type Overview } from "../account/ui";

// The summary: the account told in a few sentences, with the things you can do set right into the prose.
// Facts (names, dates, amounts) are set in full ink; the connective words sit a step back in ink-soft.

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n: number) => NUMBER_WORDS[n] ?? String(n);

/** Month and day, with the year only when it isn't this year. */
export function when(date: Date): string {
  const sameYear = date.getUTCFullYear() === new Date().getUTCFullYear();
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** "A", "A and B", "A, B, and C". */
function list(items: ReactNode[], separator = ","): ReactNode[] {
  if (items.length <= 1) return items;
  if (items.length === 2) return [items[0], " and ", items[1]];
  return items.flatMap((item, i) =>
    i === 0 ? [item] : i === items.length - 1 ? [`${separator} and `, item] : [`${separator} `, item]
  );
}

function Fact({ children }: { children: ReactNode }) {
  return <span className={cn("text-ink", numerals)}>{children}</span>;
}

// Actions read as part of the sentence: the same serif, set in italic, on a gilt underline.
const actionClass =
  "cursor-pointer rounded-[2px] text-ink italic underline decoration-gilt decoration-[0.055em] underline-offset-[0.2em] motion-safe:transition-colors hover:decoration-ink focus-visible:outline-offset-4";
// The one that matters most right now (a failed payment) is also washed in gilt.
const urgentClass = "bg-gilt-glow px-[0.18em] -mx-[0.06em] shadow-[inset_0_-0.06em_0_var(--gilt)] no-underline";

function A({ href, external = false, children }: { href: string; external?: boolean; children: ReactNode }) {
  return (
    <a
      href={href}
      className={actionClass}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
      {external ? (
        <>
          <span aria-hidden className="ml-[0.12em] text-[0.6em] not-italic align-[0.35em] text-ink-mute">
            &#8599;
          </span>
          <span className="sr-only"> (opens in a new tab)</span>
        </>
      ) : null}
    </a>
  );
}

function Act({
  action,
  pendingLabel,
  urgent = false,
  children,
}: {
  action: () => Promise<void>;
  pendingLabel: string;
  urgent?: boolean;
  children: ReactNode;
}) {
  return (
    <form action={action} className="inline">
      <FormButton
        variant="bare"
        pendingLabel={pendingLabel}
        className={cn(
          actionClass,
          "inline min-w-0 gap-0 text-left align-baseline disabled:cursor-wait disabled:opacity-60 [&_svg]:mr-[0.25em] [&_svg]:inline",
          urgent && urgentClass
        )}
      >
        {children}
      </FormButton>
    </form>
  );
}

const Billing = ({ children, urgent }: { children: ReactNode; urgent?: boolean }) => (
  <Act action={openBillingPortalAction} pendingLabel="Opening billing…" urgent={urgent}>
    {children}
  </Act>
);
const SubscribeAct = ({ children }: { children: ReactNode }) => (
  <Act action={startCheckoutAction} pendingLabel="Opening checkout…">
    {children}
  </Act>
);

// ---------------------------------------------------------------------------------------------------------
// Deployments

const GROUPS: { status: Deployment["status"]; phrase: (n: number) => string }[] = [
  { status: "active", phrase: () => "live" },
  { status: "provisioning", phrase: () => "being set up" },
  { status: "planned", phrase: () => "scheduled" },
  { status: "failed", phrase: (n) => (n === 1 ? "that needs attention" : "that need attention") },
  { status: "suspended", phrase: () => "suspended" },
];

/** "Northwind Analytics has one deployment live, Northwind, and one being set up, Northwind staging." */
function deploymentSentence(org: string, deployments: Deployment[]): ReactNode {
  const groups = GROUPS.map((g) => ({ ...g, items: deployments.filter((d) => d.status === g.status) })).filter(
    (g) => g.items.length
  );
  if (!groups.length) {
    return (
      <>
        <Fact>{org}</Fact> doesn’t have any deployments yet.
      </>
    );
  }
  const parts = groups.map((g, i) => {
    const n = g.items.length;
    const noun = i === 0 ? (n === 1 ? " deployment" : " deployments") : "";
    const names = n <= 3 ? list(g.items.map((d) => <Fact key={d.id}>{d.name}</Fact>)) : null;
    return (
      <span key={g.status}>
        <Fact>{count(n)}</Fact>
        {noun} {g.phrase(n)}
        {names ? <>, {names}</> : null}
      </span>
    );
  });
  // Name lists use commas, so three or more groups are separated with semicolons.
  const joined =
    parts.length === 1
      ? parts
      : parts.length === 2
        ? [parts[0], ", and ", parts[1]]
        : list(parts, ";");
  return (
    <>
      <Fact>{org}</Fact> has {joined}.
    </>
  );
}

/** What a failed payment puts at risk, as the object of "keep … running". */
function keepRunning(deployments: Deployment[]): ReactNode {
  const live = deployments.filter((d) => d.status === "active");
  if (live.length === 1) return <>to keep <Fact>{live[0].name}</Fact> running</>;
  if (live.length > 1) return "to keep your deployments running";
  return "to keep your plan active";
}

// ---------------------------------------------------------------------------------------------------------
// The paragraph

export function Summary({ overview, checkout }: { overview: Overview; checkout?: string }) {
  const { user, organization, subscription: sub, deployments, billing } = overview;
  const sentences: ReactNode[] = [];
  const trailing: ReactNode[] = [];

  const live = deployments.filter((d) => d.status === "active");
  const consoleAction =
    live.length === 1 ? (
      <A key="console" href={live[0].consoleUrl} external>
        Open the console
      </A>
    ) : live.length > 1 ? (
      <A key="console" href="#deployments">
        Open a console
      </A>
    ) : null;

  const price = billing?.price ? formatMoney(billing.price.amount, billing.price.currency) : null;
  const perInterval = billing?.price ? `${price} a ${billing.price.interval}` : null;
  const card = billing?.paymentMethod ? (
    <>
      the <Fact>{brandLabel(billing.paymentMethod.brand)}</Fact> ending <Fact>{billing.paymentMethod.last4}</Fact>
    </>
  ) : null;
  const plan = <Fact>{PLAN_NAME}</Fact>;
  const status = sub?.status;
  const running = status === "active" || status === "trialing";

  if (checkout === "success") {
    sentences.push(running ? "Thanks, checkout is complete." : "Thanks, checkout is complete; your plan will show here in a moment.");
  }

  if (!organization) {
    sentences.push(
      <>
        You’re signed in as <Fact>{user.email}</Fact>, but this account isn’t connected to an
        organization yet.
      </>,
      <>
        <A href="/contact">Contact us</A> to have it linked, or <A href="/pricing">see pricing</A> if you’re
        just getting started.
      </>
    );
    return <Paragraph sentences={sentences} trailing={trailing} />;
  }

  const org = organization.name;
  const deps = deploymentSentence(org, deployments);
  const noDeployments = !deployments.some((d) => d.status !== "deprovisioned");

  if (!sub) {
    sentences.push(
      noDeployments ? (
        <>
          <Fact>{org}</Fact> doesn’t have a plan or any deployments yet.
        </>
      ) : (
        <>
          {deps} There’s no plan on the account yet.
        </>
      ),
      <>
        <SubscribeAct>Subscribe to {PLAN_NAME}</SubscribeAct> to get started (it’s{" "}
        {perInterval ? <Fact>{perInterval}</Fact> : "billed monthly"}), or{" "}
        <A href={BOOKING_URL}>book a call</A> if you’d like to talk it through first.
      </>
    );
  } else if (status === "past_due" || status === "unpaid") {
    const open = billing?.invoices.find((i) => i.status === "open" || i.status === "uncollectible");
    const amount = open ? formatMoney(open.amount, open.currency) : price;
    sentences.push(
      <>
        Your last payment{amount ? <> of <Fact>{amount}</Fact></> : null}
        {card ? <>, to {card},</> : null}{" "}
        didn’t go through.
      </>,
      <>
        <Billing urgent>Update your payment method</Billing>
        {sub.graceUntil ? (
          <>
            {" "}by <Fact>{when(sub.graceUntil)}</Fact>
          </>
        ) : null}{" "}
        {keepRunning(deployments)}
        {!sub.graceUntil || !live.length
          ? "."
          : live.length === 1
            ? "; after that it’s suspended."
            : "; after that they’re suspended."}
      </>,
      deps
    );
    if (consoleAction) trailing.push(consoleAction);
  } else if (status === "canceled" || status === "incomplete_expired") {
    sentences.push(
      sub.currentPeriodEnd ? (
        <>
          Your {plan} plan ended on <Fact>{when(sub.currentPeriodEnd)}</Fact>.
        </>
      ) : (
        <>Your {plan} plan has ended.</>
      ),
      noDeployments ? null : deps,
      <>
        <SubscribeAct>Subscribe again</SubscribeAct> whenever you’re ready, or{" "}
        <A href="/contact">talk to us</A> first.
      </>
    );
    if (billing?.invoices.length) trailing.push(<A key="invoices" href="#invoices">Past invoices</A>);
  } else if (status === "incomplete") {
    sentences.push(
      deps,
      <>
        Your first {plan} payment hasn’t gone through yet. <Billing>Check it in billing</Billing>.
      </>
    );
  } else if (status === "paused") {
    sentences.push(
      deps,
      <>
        Your {plan} plan is paused. <Billing>Resume it in billing</Billing>.
      </>
    );
  } else if (sub.cancelAtPeriodEnd) {
    const end = sub.currentPeriodEnd;
    sentences.push(
      deps,
      <>
        Your {plan} plan {end ? <>ends on <Fact>{when(end)}</Fact></> : "is set to end"} and won’t renew.
      </>,
      <>
        If you change your mind, <Billing>renew it in billing</Billing>.
      </>
    );
    if (consoleAction) trailing.push(consoleAction);
  } else {
    // Active or trialing.
    const date = billing?.upcoming?.date ?? sub.currentPeriodEnd;
    const next = billing?.upcoming ? formatMoney(billing.upcoming.amount, billing.upcoming.currency) : price;
    sentences.push(
      noDeployments ? (
        <>
          {deps} <A href={BOOKING_URL}>Book an onboarding call</A> to plan the first one.
        </>
      ) : (
        deps
      ),
      status === "trialing" ? (
        <>
          Your {plan} trial {date ? <>runs until <Fact>{when(date)}</Fact></> : "is underway"}
          {perInterval ? <>; after that it’s <Fact>{perInterval}</Fact></> : null}
          {card ? <>, charged to {card}</> : null}.
        </>
      ) : date ? (
        <>
          Your {plan} plan renews on <Fact>{when(date)}</Fact>
          {next ? <> for <Fact>{next}</Fact></> : null}
          {card ? <>, charged to {card}</> : null}.
        </>
      ) : (
        <>Your {plan} plan is active.</>
      )
    );
    if (consoleAction) trailing.push(consoleAction);
    trailing.push(<Billing key="billing">Manage billing</Billing>);
  }

  return <Paragraph sentences={sentences} trailing={trailing} />;
}

function Paragraph({ sentences, trailing }: { sentences: ReactNode[]; trailing: ReactNode[] }) {
  const body = sentences.filter(Boolean);
  return (
    // A div, not a p: the inline actions include forms.
    <div className="font-display max-w-[44rem] text-[1.75rem] leading-[1.32] font-normal tracking-[-0.005em] text-pretty text-ink-mute sm:text-[2.375rem] sm:leading-[1.28]">
      {body.map((s, i) => (
        <span key={i}>
          {i > 0 ? " " : null}
          {s}
        </span>
      ))}
      {trailing.length ? (
        <span className="mt-[0.35em] block">
          {trailing.map((t, i) => (
            <span key={i}>
              {i > 0 ? (
                <span aria-hidden className="mx-[0.45em] text-ink-faint">
                  &middot;
                </span>
              ) : null}
              {t}
            </span>
          ))}
        </span>
      ) : null}
    </div>
  );
}
