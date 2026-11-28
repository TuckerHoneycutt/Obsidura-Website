import type { ReactNode } from "react";
import Link from "next/link";
import { FormButton } from "@/components/account/form-button";
import { logOutAction } from "@/lib/auth/actions";
import { openBillingPortalAction, startCheckoutAction } from "@/lib/billing/actions";
import { cn } from "@/lib/utils";
import {
  DEPLOYMENT_STATUS,
  hasEnded,
  numerals,
  PLAN_NAME,
  subscriptionStatus,
  type Deployment,
  type Overview,
  type Tone,
} from "../account/ui";

// The "console sidebar" view: a persistent rail on the left, a dense work pane on the right.

export const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "deployments", label: "Deployments" },
  { id: "billing", label: "Billing" },
  { id: "team", label: "Team" },
  { id: "settings", label: "Settings" },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];
export const isSection = (v: string | undefined): v is SectionId => SECTIONS.some((s) => s.id === v);

export const label = "text-[11px] leading-4 font-medium tracking-[0.12em] uppercase text-ink-mute";
export const focus =
  "outline-none focus-visible:ring-2 focus-visible:ring-gilt focus-visible:ring-offset-2 focus-visible:ring-offset-paper";
const btnBase = cn(
  "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-colors disabled:cursor-wait disabled:opacity-60",
  focus
);
export const btnPrimary = cn(btnBase, "bg-ink text-paper hover:bg-ink-soft");
export const btnSecondary = cn(btnBase, "border border-rule bg-paper text-ink hover:border-ink-mute light:bg-white");
export const btnQuiet = cn(btnBase, "text-ink-soft hover:bg-paper-warm hover:text-ink");
export const textLink = cn("rounded-sm text-ink underline decoration-rule underline-offset-4 hover:decoration-ink", focus);

/** A small status lamp. Green is running, gilt needs you, faint is idle; setting up glows softly. */
export function Lamp({ tone, busy = false, className }: { tone: Tone; busy?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-flex size-2 shrink-0", className)}>
      {busy ? <span className="absolute inset-0 rounded-full bg-ink-mute opacity-50 motion-safe:animate-ping" /> : null}
      <span
        className={cn(
          "relative size-2 rounded-full",
          tone === "ok" && "bg-ok shadow-[0_0_0_3px_var(--ok-wash)]",
          tone === "attention" && "bg-gilt shadow-[0_0_0_3px_var(--gilt-glow)]",
          tone === "neutral" && (busy ? "bg-ink-mute" : "bg-ink-faint")
        )}
      />
    </span>
  );
}

export function DeploymentLamp({ d }: { d: Deployment }) {
  return <Lamp tone={DEPLOYMENT_STATUS[d.status].tone} busy={d.status === "provisioning"} />;
}

export function External({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn("relative", className)}>
      {children}
      <span aria-hidden>&#8599;</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function BillingButton({ label: text = "Manage billing", primary = false }: { label?: string; primary?: boolean }) {
  return (
    <form action={openBillingPortalAction}>
      <FormButton variant="bare" pendingLabel="Opening billing" className={primary ? btnPrimary : btnSecondary}>
        {text}
      </FormButton>
    </form>
  );
}

export function SubscribeButton() {
  return (
    <form action={startCheckoutAction}>
      <FormButton variant="bare" pendingLabel="Opening checkout" className={btnPrimary}>
        Subscribe
      </FormButton>
    </form>
  );
}

function LogOut({ className }: { className?: string }) {
  return (
    <form action={logOutAction} className={className}>
      <button type="submit" className={btnSecondary}>
        Log out
      </button>
    </form>
  );
}

/** The plan in a few words with its lamp, for the rail and the overview. */
export function planState(overview: Overview): { text: string; tone: Tone } {
  const { organization, subscription: sub } = overview;
  if (!organization) return { text: "No organization", tone: "neutral" };
  if (!sub) return { text: "No plan", tone: "neutral" };
  if (hasEnded(sub)) return { text: "Plan ended", tone: "neutral" };
  const s = subscriptionStatus(sub);
  return { text: s.label, tone: s.tone };
}

export function Rail({
  overview,
  section,
  href,
}: {
  overview: Overview;
  section: SectionId;
  href: (s: SectionId) => string;
}) {
  const { user, organization, deployments } = overview;
  const plan = planState(overview);
  const people = new Set(deployments.flatMap((d) => d.members.map((m) => m.email))).size;
  const counts: Partial<Record<SectionId, number>> = { deployments: deployments.length, team: people };

  return (
    <aside
      aria-label="Account"
      className="border-b border-rule bg-paper-warm/60 lg:sticky lg:self-start lg:top-24 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:flex-col lg:rounded-lg lg:border lg:light:bg-paper-warm"
    >
      {/* Organization */}
      <div className="flex items-center gap-3 px-5 pt-4 pb-3 lg:block lg:border-b lg:border-rule lg:px-4 lg:pt-4 lg:pb-4">
        <div className="min-w-0 flex-1">
          <p className={label}>Organization</p>
          <p className="mt-1 truncate text-[15px] font-semibold text-ink">{organization?.name ?? "Not set up yet"}</p>
          <p className="mt-1 flex items-center gap-2 text-[12px] text-ink-mute">
            <Lamp tone={plan.tone} />
            <span>
              {organization ? `${PLAN_NAME} · ` : ""}
              {plan.text}
            </span>
          </p>
        </div>
        <LogOut className="shrink-0 lg:hidden" />
      </div>

      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {/* Sections */}
        <nav aria-label="Account sections" className="px-3 lg:px-2 lg:pt-3">
          <ul className="relative flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
            {SECTIONS.map((s) => {
              const current = s.id === section;
              const count = counts[s.id];
              return (
                <li key={s.id} className="shrink-0">
                  <Link
                    href={href(s.id)}
                    scroll={false}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "flex h-8 items-center gap-2 rounded-md px-2.5 text-[13.5px] whitespace-nowrap transition-colors",
                      focus,
                      current
                        ? "bg-paper font-medium text-ink shadow-[inset_2px_0_0_var(--gilt),0_0_0_1px_var(--rule)] light:bg-white"
                        : "text-ink-soft hover:bg-paper/70 hover:text-ink"
                    )}
                  >
                    <span className="flex-1">{s.label}</span>
                    {count !== undefined ? (
                      <span className={cn("text-[11.5px] text-ink-mute", numerals)}>{count}</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Deployment health: every deployment, its lamp and a way into its console, from any section. */}
        <section aria-labelledby="rail-health" className="border-t border-rule px-5 pt-3 pb-4 lg:mt-3 lg:px-4">
          <div className="flex items-baseline justify-between">
            <h2 id="rail-health" className={label}>
              Deployment health
            </h2>
            {deployments.length ? (
              <span className={cn("text-[11.5px] text-ink-mute", numerals)}>
                {deployments.filter((d) => d.status === "active").length}/{deployments.length} live
              </span>
            ) : null}
          </div>
          {deployments.length ? (
            <ul className="relative mt-2 flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-0 lg:overflow-visible lg:pb-0">
              {deployments.map((d) => (
                <li
                  key={d.id}
                  className="flex min-w-[15rem] shrink-0 items-center gap-2.5 rounded-md border border-rule bg-paper px-2.5 py-2 lg:min-w-0 lg:rounded-none lg:border-0 lg:border-b lg:bg-transparent lg:px-0 lg:last:border-b-0 light:bg-white lg:light:bg-transparent"
                >
                  <DeploymentLamp d={d} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{d.name}</p>
                    <p className="text-[11.5px] text-ink-mute">{DEPLOYMENT_STATUS[d.status].label}</p>
                  </div>
                  {d.status === "active" ? (
                    <External
                      href={d.consoleUrl}
                      className={cn(
                        "inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-rule bg-paper px-2 text-[12px] font-medium text-ink transition-colors hover:border-ink-mute light:bg-white",
                        focus
                      )}
                    >
                      Open console
                    </External>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[12.5px] text-ink-mute">No deployments yet.</p>
          )}
        </section>
      </div>

      {/* Signed in */}
      <div className="hidden border-t border-rule px-4 py-3 lg:block">
        <p className={label}>Signed in</p>
        {user.name ? <p className="mt-1 truncate text-[13px] text-ink">{user.name}</p> : null}
        <p className="truncate text-[12.5px] text-ink-mute" title={user.email}>
          {user.email}
        </p>
        <LogOut className="mt-2.5 [&_button]:w-full" />
      </div>
    </aside>
  );
}

/** A section's compact title bar: breadcrumb, title, actions on the right. */
export function PaneHead({
  org,
  title,
  description,
  actions,
}: {
  org: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end gap-x-4 gap-y-3 border-b border-rule pb-3">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-ink-mute">
          {org} <span aria-hidden>/</span> <span className="sr-only">,</span>
          {title}
        </p>
        <h1 className="font-display mt-0.5 text-[1.85rem] leading-tight font-normal text-ink">{title}</h1>
        {description ? <p className="mt-0.5 text-[13px] text-ink-mute">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

/** A titled block of rows inside a section. */
export function Block({
  id,
  title,
  meta,
  actions,
  children,
}: {
  id: string;
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-h`} className="mt-7">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id={`${id}-h`} className="text-[13px] font-semibold text-ink">
          {title}
        </h2>
        {meta ? <span className="text-[12px] text-ink-mute">{meta}</span> : null}
        {actions ? <div className="ml-auto flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <div className="overflow-hidden rounded-md border border-rule bg-paper light:bg-white">{children}</div>
    </section>
  );
}

/** Label/value rows: two columns, tight. */
export function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-rule text-[13.5px]">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-x-4 gap-y-0.5 px-3.5 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center">
          <dt className="text-ink-mute">{k}</dt>
          <dd className="min-w-0 text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return <p className="px-3.5 py-4 text-[13.5px] text-ink-mute">{children}</p>;
}

export const th = "px-3.5 py-2 text-left text-[11px] font-medium tracking-[0.08em] uppercase text-ink-mute";
export const td = "px-3.5 py-2.5 align-middle";
