import type { ReactNode } from "react";
import { FormButton } from "@/components/account/form-button";
import type { AccountOverview } from "@/lib/account/data";
import { openBillingPortalAction, startCheckoutAction } from "@/lib/billing/actions";
import { cn } from "@/lib/utils";

// The portal is set like the Pantheon console (a deployment's own front page): serif titles with a plain
// description beside them, caps kickers, white rounded cards with a soft shadow, pill buttons, hairlines.

export type Overview = AccountOverview;
export type Subscription = NonNullable<AccountOverview["subscription"]>;
export type Deployment = AccountOverview["deployments"][number];
export type Billing = NonNullable<AccountOverview["billing"]>;

export const PLAN_NAME = "Pantheon Engine";

export const caps = "text-[11px] leading-4 font-semibold tracking-[0.16em] uppercase";
const pillBase =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition-colors disabled:cursor-wait disabled:opacity-50";
export const pillDark = cn(pillBase, "bg-ink text-paper hover:bg-ink-soft");
export const pillSoft = cn(
  pillBase,
  "bg-paper-warm text-ink shadow-[inset_0_0_0_1px_var(--rule)] hover:shadow-[inset_0_0_0_1px_var(--ink-mute)]"
);
export const pillSmall = "h-8 px-3.5 text-[13px]";
export const linkClass = "text-ink underline decoration-rule underline-offset-4 hover:decoration-ink";
export const numerals = "[font-variant-numeric:lining-nums_tabular-nums]";

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
export const formatDate = (date: Date) => dateFormat.format(date);
export const formatShortDate = (date: Date) => shortDate.format(date);

export function formatMoney(amount: number, currency: string): string {
  const value = amount / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-[5.5rem] border-t border-rule pt-3">
      <dd className={cn("font-display text-[1.75rem] leading-none text-ink", numerals)}>{value}</dd>
      <dt className={cn(caps, "mt-2 text-ink-mute")}>{label}</dt>
    </div>
  );
}

/** A section: serif title with a short plain description beside it, actions on the right. */
export function Section({
  id,
  title,
  description,
  actions,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section id={id} aria-labelledby={headingId} className="border-b border-rule py-10 last:border-b-0">
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <h2 id={headingId} className="font-display text-[1.75rem] leading-tight font-normal text-ink">
          {title}
        </h2>
        {description ? <p className="text-[13px] text-ink-mute">{description}</p> : null}
        {actions ? <div className="ml-auto flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-rule bg-paper px-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-16px_rgb(0_0_0/0.18)] sm:px-6 light:bg-white",
        className
      )}
    >
      {children}
    </div>
  );
}

/** A small titled card for the overview and billing grids. */
export function Tile({ label, children, footer }: { label: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Card className="flex flex-col py-5">
      <p className={cn(caps, "text-ink-mute")}>{label}</p>
      <div className="mt-3 flex-1">{children}</div>
      {footer ? <div className="mt-5 flex flex-wrap gap-2">{footer}</div> : null}
    </Card>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-5 py-8 text-center">
      <p className="font-display max-w-[36ch] text-[1.25rem] leading-snug text-ink-mute italic">{children}</p>
      {action}
    </div>
  );
}

export type Tone = "ok" | "attention" | "neutral";

/** A soft pill with a dot: green when all's well, gilt when it needs you. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-[12px] font-medium",
        tone === "attention" ? "bg-gilt-glow text-ink shadow-[inset_0_0_0_1px_var(--gilt)]" : "bg-paper-warm text-ink-soft"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          tone === "ok" && "bg-ok",
          tone === "attention" && "bg-gilt",
          tone === "neutral" && "bg-ink-faint"
        )}
      />
      {children}
    </span>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-lg bg-paper-warm px-4 py-3 text-[14px] text-ink-soft">
      {children}
    </p>
  );
}

/** Label/value rows. */
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-rule text-[14px]">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-x-4 gap-y-1 py-3.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
          <dt className="text-ink-mute">{label}</dt>
          <dd className="min-w-0 text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ManageBilling({
  primary = false,
  label = "Manage billing",
  className,
}: {
  primary?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <form action={openBillingPortalAction}>
      <FormButton variant="bare" pendingLabel="Opening billing" className={cn(primary ? pillDark : pillSoft, className)}>
        {label}
      </FormButton>
    </form>
  );
}

export function Subscribe() {
  return (
    <form action={startCheckoutAction}>
      <FormButton variant="bare" pendingLabel="Opening checkout" className={pillDark}>
        Subscribe
      </FormButton>
    </form>
  );
}

export const SUBSCRIPTION_STATUS: Record<Subscription["status"], { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "ok" },
  trialing: { label: "Trial", tone: "ok" },
  past_due: { label: "Payment failed", tone: "attention" },
  unpaid: { label: "Payment failed", tone: "attention" },
  incomplete: { label: "Payment pending", tone: "attention" },
  incomplete_expired: { label: "Ended", tone: "neutral" },
  canceled: { label: "Ended", tone: "neutral" },
  paused: { label: "Paused", tone: "neutral" },
};

export function subscriptionStatus(sub: Subscription): { label: string; tone: Tone } {
  const status = SUBSCRIPTION_STATUS[sub.status];
  return sub.cancelAtPeriodEnd && status.tone === "ok" ? { label: "Canceling", tone: "neutral" } : status;
}

export function hasEnded(sub: Subscription | null): boolean {
  return !sub || sub.status === "canceled" || sub.status === "incomplete_expired";
}

export const DEPLOYMENT_STATUS: Record<Deployment["status"], { label: string; tone: Tone }> = {
  active: { label: "Live", tone: "ok" },
  provisioning: { label: "Setting up", tone: "neutral" },
  planned: { label: "Scheduled", tone: "neutral" },
  suspended: { label: "Suspended", tone: "attention" },
  failed: { label: "Needs attention", tone: "attention" },
  deprovisioned: { label: "Removed", tone: "neutral" },
};

/** Open console / Visit site, for a deployment that's up. */
export function DeploymentLinks({ deployment: d, small = false }: { deployment: Deployment; small?: boolean }) {
  if (d.status !== "active") return null;
  return (
    <>
      <a href={d.consoleUrl} target="_blank" rel="noopener noreferrer" className={cn(pillDark, small && pillSmall)}>
        Open console<span aria-hidden>&#8599;</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      <a href={d.siteUrl} target="_blank" rel="noopener noreferrer" className={cn(pillSoft, small && pillSmall)}>
        Visit site<span aria-hidden>&#8599;</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </>
  );
}

const ROLES: Record<string, string> = { operator: "Owner", member: "Member" };
export const roleLabel = (role: string) => ROLES[role] ?? role.charAt(0).toUpperCase() + role.slice(1);

const BRANDS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
};
export const brandLabel = (brand: string) => BRANDS[brand] ?? brand.charAt(0).toUpperCase() + brand.slice(1);
